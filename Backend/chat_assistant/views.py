import os
import json
import re
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.conf import settings
from .ai_service import query_agribot_ai, get_weather
from .stt_service import transcribe_audio
from products.models import Product, OfficialPrice, ProductReview
from django.db.models import Avg, Count, Q
from django.db.models.functions import Coalesce
from orders.views import create_order_and_checkout

class ChatView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        user_message = request.data.get('message', '').strip()
        history = request.data.get('history', [])
        user = request.user
        
        if not user_message:
            return Response({"error": "Message is required"}, status=400)

        # 1. Load System Prompt (Knowledge Base)
        guide_path = os.path.join(settings.BASE_DIR, 'AGRIGOV_GUIDE.md')
        try:
            with open(guide_path, 'r', encoding='utf-8') as f:
                system_prompt = f.read()
        except FileNotFoundError:
            system_prompt = "You are AgriBot, the AI assistant for AgriGov."

        # Add ordering instructions to system prompt
        system_prompt += "\n\n### ORDERING CAPABILITY ###\n"
        system_prompt += "You can help users order products. When a user wants to buy something:\n"
        system_prompt += "1. Search for the product in the provided context.\n"
        system_prompt += "2. If multiple farmers sell it, list the three most recently added sellers (which appear first in the context list).\n"
        system_prompt += "3. Confirm the product name, farmer, price per unit, and ask for the quantity.\n"
        system_prompt += "4. IMPORTANT: When the user says 'I confirm the order' or 'confirm' or 'yes', you MUST output the JSON block below to trigger the payment.\n"
        system_prompt += "5. DO NOT ask for address or phone. Just output the JSON.\n"
        system_prompt += "ACTION JSON FORMAT:\n"
        system_prompt += '{"action": "place_order", "product_id": <ID>, "quantity": <QTY>}\n'

        # 2. Build RAG Context based on User Data and DB
        context_lines = []
        context_lines.append(f"Current User Info: Name={user.full_name}, Username={user.username}, Role={user.role}, Address={user.address}, Phone={user.phone}")
        
        # --- DYNAMIC DATA FETCHING ---
        msg_lower = user_message.lower()
        
        # A. Personalized Weather (Based on user address)
        if any(w in msg_lower for w in ["weather", "طقس", "climat"]):
            location = user.address if user.address else "Algiers"
            city = location.split(',')[0].strip() if ',' in location else location
            weather_info = get_weather(city)
            context_lines.append(f"Weather for user's location ({city}): {weather_info}")

        # B. Best Rated Products
        if any(w in msg_lower for w in ["best rating", "top rated", "best product", "تقييم", "أفضل"]):
            top_products = Product.objects.annotate(
                avg_rating=Coalesce(Avg('reviews__rating'), 0.0)
            ).order_by('-avg_rating')[:3]
            
            if top_products:
                prod_list = ", ".join([f"{p.name} (Rating: {p.avg_rating}/5 by {p.farmer.username})" for p in top_products])
                context_lines.append(f"Top rated products in market: {prod_list}")

        # C. Product Search
        search_keywords = ["buy", "order", "price", "available", "market", "sell", "confirm", "شراء", "طلب", "سعر", "متاح", "منتج", "تأكيد"]
        if any(w in msg_lower for w in search_keywords) or len(user_message.split()) < 4:
            # Simple keyword search
            query = Q()
            words = user_message.split()
            for word in words:
                if len(word) > 2:
                    query |= Q(name__icontains=word)
            
            found_products = Product.objects.filter(query, quantity__gt=0).select_related('farmer').order_by('-created_at')[:10]
            if found_products:
                prod_data = []
                for p in found_products:
                    op = OfficialPrice.objects.filter(product_name=p.name).first()
                    price = op.price if op else "N/A"
                    prod_data.append(f"ID: {p.id} | Name: {p.name} | Farmer: {p.farmer.username} | Stock: {p.quantity} | Price: {price} DA")
                
                context_lines.append("MATCHING PRODUCTS IN MARKET:\n" + "\n".join(prod_data))

        # D. Official Price Reference
        official_prices = OfficialPrice.objects.all().order_by('-date_set')[:5]
        if official_prices:
            price_context = "Official Market Prices Reference: " + ", ".join([f"{p.product_name} ({p.price} DA)" for p in official_prices])
            context_lines.append(price_context)

        context_data = "\n".join(context_lines)

        # 3. Query the AI
        ai_response = query_agribot_ai(system_prompt, context_data, user_message, history)

        # 4. Check for Action JSON in AI response
        checkout_url = None
        order_id = None
        
        # Look for the JSON action block
        action_match = re.search(r'\{"action":\s*"place_order",\s*"product_id":\s*(\d+),\s*"quantity":\s*(\d+)\}', ai_response)
        
        if action_match:
            try:
                product_id = int(action_match.group(1))
                quantity = int(action_match.group(2))
                
                # Check if user has address and phone
                if not user.address or not user.phone:
                    ai_response += "\n\n(Note: I couldn't complete the order because your address or phone number is missing in your profile. Please update them first!)"
                else:
                    # Execute order logic
                    order_result = create_order_and_checkout(
                        buyer=user,
                        product_id=product_id,
                        quantity=quantity,
                        address=user.address,
                        phone=user.phone
                    )
                    
                    checkout_url = order_result.get('checkout_url')
                    order_id = order_result.get('order_id')
                    
                    if checkout_url:
                        ai_response = re.sub(r'\{"action":\s*"place_order".*?\}', "", ai_response).strip()
                        ai_response += f"\n\n✅ **Order Initiated!** I have prepared your order. Click the payment button below to complete the purchase."
                    else:
                        ai_response += f"\n\n❌ **Error:** {order_result.get('message', 'Could not generate payment link.')}"
            except Exception as e:
                ai_response += f"\n\n(System Error during ordering: {str(e)})"

        return Response({
            "response": ai_response,
            "checkout_url": checkout_url,
            "order_id": order_id,
            "role_context_used": user.role
        })

class TranscribeView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        audio_file = request.FILES.get('audio')
        if not audio_file:
            return Response({"error": "No audio file provided"}, status=400)

        # Save temporarily
        temp_path = os.path.join(settings.MEDIA_ROOT, 'temp_audio.m4a')
        with open(temp_path, 'wb+') as destination:
            for chunk in audio_file.chunks():
                destination.write(chunk)

        try:
            transcript = transcribe_audio(temp_path)
            
            if transcript == "ERROR_MISSING_KEY" or transcript == "ERROR_UNAUTHORIZED":
                return Response({"transcript": "", "error": "AI API Configuration Issue. Please check your OPENAI_API_KEY."})
            elif transcript == "ERROR_API_FAILED":
                return Response({"transcript": "", "error": "Transcription failed. Please try again or type your message."})
            
            return Response({"transcript": transcript})
        finally:
            if os.path.exists(temp_path):
                os.remove(temp_path)
