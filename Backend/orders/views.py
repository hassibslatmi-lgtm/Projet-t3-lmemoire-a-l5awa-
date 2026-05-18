import requests
import json
from django.shortcuts import get_object_or_404
from django.conf import settings
from django.views.decorators.csrf import csrf_exempt
from django.http import HttpResponse
from django.db.models import Sum
from django.db import transaction 

from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response

from .models import Order, OrderItem
from .serializers import OrderSerializer
from products.models import Product, OfficialPrice, PriceHistory, Category
from django.db.models.functions import TruncMonth
from django.db.models import Count, Avg

@transaction.atomic
def create_order_and_checkout(buyer, product_id, quantity, address, phone):
    """
    Core logic to create an order and generate a Chargily checkout URL.
    Returns a dictionary with result data or raises an exception.
    """
    # 1. التحقق من وجود المنتج والكمية الكافية
    product = get_object_or_404(Product, id=product_id)
    
    if product.quantity < quantity:
        raise ValueError(f"الكمية المطلوبة غير متوفرة. المتبقي في المخزن: {product.quantity} فقط.")

    farmer_user = product.farmer 
    
    # Use the farmer's specific price instead of the official benchmark
    if product.price is None:
         # Fallback to official price if farmer hasn't set one, though validation should prevent this
         price_entry = OfficialPrice.objects.filter(product_name=product.name).first()
         if not price_entry:
             raise ValueError(f"Price for {product.name} not found in system.")
         unit_price = price_entry.price
    else:
         unit_price = product.price
    
    total_price = int(unit_price * quantity)

    try:
        farm_loc = farmer_user.farmer.farm_location
    except:
        farm_loc = "Marketplace"

    # 2. إنشاء الطلب
    order = Order.objects.create(
        buyer=buyer,
        farmer=farmer_user,
        pickup_address=farm_loc,
        shipping_address=address,
        phone_number=phone,
        total_amount=total_price,
        status='paid',   
        is_paid=True     
    )

    # 3. إنشاء عنصر الطلب
    OrderItem.objects.create(
        order=order, 
        product=product, 
        quantity=quantity, 
        price_at_purchase=unit_price
    )

    # 4. تحديث الكمية في المخزن (الخصم)
    product.quantity -= quantity
    product.save()

    # 5. التعامل مع بوابة الدفع Chargily
    url = f"{settings.CHARGILY_BASE_URL}/checkouts"
    headers = {
        "Authorization": f"Bearer {settings.CHARGILY_SECRET_KEY}",
        "Content-Type": "application/json",
    }
    
    # Redirect to Homepage after payment as requested
    success_url = "http://localhost:5173/" 
    
    payload = {
        "amount": total_price,
        "currency": "dzd",
        "success_url": success_url, 
        "metadata": {"order_id": str(order.id)}
    }
    
    try:
        resp = requests.post(url, json=payload, headers=headers)
        if resp.status_code in [200, 201]:
            res_data = resp.json()
            order.chargily_invoice_id = res_data.get('id')
            order.save()
            return {
                "checkout_url": res_data.get('checkout_url'), 
                "order_id": order.id,
                "message": "Order created and payment link generated.",
                "remaining_quantity": product.quantity
            }
    except Exception as e:
        print(f"Chargily API Error: {e}")

    return {
        "order_id": order.id,
        "message": "Order created locally, but payment link generation failed.",
        "remaining_quantity": product.quantity
    }

# =========================================================
# 1. إنشاء الطلب (المشتري) - الواجهة المستخدمة من طرف المتجر
# =========================================================
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def place_order(request):
    data = request.data
    buyer = request.user
    
    product_id = data.get('product_id')
    quantity = int(data.get('quantity', 1))
    address = data.get('address')
    phone = data.get('phone')

    if not address or not phone:
        return Response({"error": "Address and phone are required"}, status=400)

    try:
        result = create_order_and_checkout(buyer, product_id, quantity, address, phone)
        return Response(result, status=201)
    except ValueError as e:
        return Response({"error": str(e)}, status=400)
    except Exception as e:
        return Response({"error": "An unexpected error occurred during order creation."}, status=500)


# =========================================================
# 2. تحكم الفلاح
# =========================================================
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def mark_order_processing(request, order_id):
    order = get_object_or_404(Order, id=order_id, farmer=request.user)
    order.status = 'processing' 
    order.save()
    return Response({"message": "Order is ready for Transporter"})

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def farmer_dashboard_stats(request):
    user = request.user
    revenue = Order.objects.filter(farmer=user, is_paid=True).aggregate(Sum('total_amount'))['total_amount__sum'] or 0
    return Response({
        "total_products": Product.objects.filter(farmer=user).count(),
        "total_orders": Order.objects.filter(farmer=user).count(),
        "total_revenue": float(revenue)
    })

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def farmer_orders_list(request):
    orders = Order.objects.filter(farmer=request.user).order_by('-created_at')
    serializer = OrderSerializer(orders, many=True)
    return Response(serializer.data)


# =========================================================
# 3. تحكم الناقل (Available, Accept, Reject)
# =========================================================
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def available_missions(request):
    transporter_user = request.user
    trans_addr = transporter_user.address

    if not trans_addr:
        return Response({"error": "يرجى كتابة عنوانك في البروفايل"}, status=400)

    missions = Order.objects.filter(
        status='paid',
        transporter__isnull=True,
        farmer__farmer__farm_location__icontains=trans_addr.strip()
    ).distinct().order_by('-created_at')

    serializer = OrderSerializer(missions, many=True)
    return Response(serializer.data)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def accept_mission(request, order_id):
    order = get_object_or_404(Order, id=order_id)
    if order.transporter:
        return Response({"error": "هذه المهمة مأخوذة من قبل ناقل آخر"}, status=400)
    
    order.transporter = request.user
    order.status = 'shipped' 
    
    # Generate Transport Authorization
    import uuid
    import datetime
    order.is_authorized = True
    order.authorization_id = f"AG-AUTH-{uuid.uuid4().hex[:8].upper()}"
    order.authorized_at = datetime.datetime.now()
    
    order.save()
    return Response({"message": "تم قبول المهمة بنجاح", "status": order.status, "auth_id": order.authorization_id})

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def reject_mission(request, order_id):
    return Response({
        "message": "تم رفض المهمة، لن تظهر لك في القائمة حالياً",
        "order_id": order_id
    })

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def transporter_dashboard_stats(request):
    import datetime
    from django.utils import timezone
    user = request.user

    all_orders  = Order.objects.filter(transporter=user)
    completed   = all_orders.filter(status='delivered').count()
    active      = all_orders.filter(status='shipped').count()
    pending     = all_orders.filter(status='processing').count()
    total       = all_orders.count()

    earnings_qs = all_orders.filter(status='delivered').aggregate(total=Sum('total_amount'))
    total_earnings = float(earnings_qs['total'] or 0)

    delivery_rate = round((completed / total * 100) if total > 0 else 0, 1)

    # Last 6 months trend
    now = timezone.now()
    monthly_trend = []
    for i in range(5, -1, -1):
        month_date = now - datetime.timedelta(days=30 * i)
        count = all_orders.filter(
            created_at__year=month_date.year,
            created_at__month=month_date.month,
            status='delivered'
        ).count()
        monthly_trend.append({
            "month": month_date.strftime('%b'),
            "completed": count
        })

    return Response({
        "missions_completed": completed,
        "active_missions":    active,
        "pending_missions":   pending,
        "total_missions":     total,
        "total_earnings":     total_earnings,
        "delivery_rate":      delivery_rate,
        "monthly_trend":      monthly_trend,
    })

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def transporter_missions_list(request):
    missions = Order.objects.filter(transporter=request.user).order_by('-created_at')
    serializer = OrderSerializer(missions, many=True)
    return Response(serializer.data)


# =========================================================
# 4. تحكم المشتري
# =========================================================
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def buyer_dashboard_stats(request):
    user = request.user
    requested_product = request.query_params.get('product')
    
    # 1. Basic Stats
    total_spent = Order.objects.filter(buyer=user, is_paid=True).aggregate(Sum('total_amount'))['total_amount__sum'] or 0
    total_orders = Order.objects.filter(buyer=user).count()
    market_products_count = Product.objects.count()

    # 2. Spending History (Last 6 Months)
    spending_history_qs = Order.objects.filter(
        buyer=user, 
        is_paid=True
    ).annotate(month=TruncMonth('created_at')).values('month').annotate(amount=Sum('total_amount')).order_by('month')
    
    spending_history = []
    for entry in spending_history_qs:
        spending_history.append({
            "month": entry['month'].strftime('%b'),
            "amount": float(entry['amount'])
        })

    # 3. Most Purchased Categories
    category_qs = OrderItem.objects.filter(
        order__buyer=user,
        order__is_paid=True
    ).values('product__category__name').annotate(volume=Count('id')).order_by('-volume')
    
    category_distribution = []
    for entry in category_qs:
        category_distribution.append({
            "name": entry['product__category__name'],
            "volume": entry['volume']
        })

    # 4. Market Products List (for dropdown)
    market_products = OfficialPrice.objects.values_list('product_name', flat=True).distinct()

    # 5. Market Price Trends
    if requested_product:
        product_name = requested_product
    else:
        # Default to top purchased product
        top_product = OrderItem.objects.filter(order__buyer=user).values('product__name').annotate(count=Count('id')).order_by('-count').first()
        product_name = top_product['product__name'] if top_product else 'Tomatoes'
    
    price_history_qs = PriceHistory.objects.filter(
        official_price__product_name__icontains=product_name
    ).order_by('changed_at')[:10]
    
    price_trend = []
    for entry in price_history_qs:
        price_trend.append({
            "label": entry.changed_at.strftime('%d %b'),
            "price": float(entry.price)
        })

    return Response({
        "total_orders": total_orders,
        "total_spent": float(total_spent),
        "market_products_count": market_products_count,
        "spending_history": spending_history,
        "category_distribution": category_distribution,
        "market_products": list(market_products),
        "price_trend": {
            "product_name": product_name,
            "data": price_trend
        }
    })

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def mark_as_delivered(request, order_id):
    order = get_object_or_404(Order, id=order_id, buyer=request.user)
    order.status = 'delivered' 
    order.save()
    return Response({"message": "Delivery confirmed"})

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def transporter_mark_delivered(request, order_id):
    order = get_object_or_404(Order, id=order_id, transporter=request.user)
    
    if order.status != 'shipped':
        return Response({"error": "يمكنك فقط تأكيد استلام الطلبات التي هي في حالة 'تم الشحن'"}, status=400)
    
    order.status = 'delivered'
    order.save()
    return Response({
        "message": "تم تحديث حالة الطلب إلى 'تم الاستلام' بنجاح",
        "status": order.status
    })

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def buyer_orders_list(request):
    orders = Order.objects.filter(buyer=request.user).order_by('-created_at')
    serializer = OrderSerializer(orders, many=True)
    return Response(serializer.data)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def update_transporter_location(request):
    lat = request.data.get('lat')
    lng = request.data.get('lng')
    print(f"Location update from {request.user.username}: Lat {lat}, Lng {lng}")
    # Here you could save to a model or update the user's profile
    return Response({"message": "Location updated"})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def farmer_product_stats(request):
    user = request.user
    if user.role != 'farmer':
        return Response({'error': 'Unauthorized'}, status=403)
        
    period = request.query_params.get('period', 'all')
    date_str = request.query_params.get('date', None)
    
    from django.utils import timezone
    import datetime
    from django.db.models import F
    
    orders = Order.objects.filter(farmer=user, is_paid=True)
    
    now = timezone.now()
    if date_str:
        try:
            target_date = datetime.datetime.strptime(date_str, '%Y-%m-%d').date()
            orders = orders.filter(created_at__date=target_date)
        except ValueError:
            pass
    elif period == 'today':
        orders = orders.filter(created_at__date=now.date())
    elif period == 'month':
        orders = orders.filter(created_at__year=now.year, created_at__month=now.month)
    elif period == 'year':
        orders = orders.filter(created_at__year=now.year)
        
    revenue = orders.aggregate(Sum('total_amount'))['total_amount__sum'] or 0
    total_orders = orders.count()
    
    order_items = OrderItem.objects.filter(order__in=orders)
    quantity_sold = order_items.aggregate(Sum('quantity'))['quantity__sum'] or 0
    
    top_product_data = order_items.values('product__name').annotate(total_qty=Sum('quantity')).order_by('-total_qty').first()
    top_product = top_product_data['product__name'] if top_product_data else 'N/A'
    
    chart_data_qs = order_items.values('product__name').annotate(revenue=Sum(F('quantity') * F('price_at_purchase'))).order_by('-revenue')
    chart_data = [{"name": item['product__name'], "revenue": float(item['revenue'])} for item in chart_data_qs]
    
    return Response({
        "revenue": float(revenue),
        "quantity_sold": quantity_sold,
        "total_orders": total_orders,
        "top_product": top_product,
        "chart_data": chart_data
    })


# =========================================================
# 5. Webhook
# =========================================================
@csrf_exempt
@api_view(['POST'])
@permission_classes([AllowAny])
def chargily_webhook(request):
    return HttpResponse(status=200)