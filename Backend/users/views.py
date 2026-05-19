from rest_framework import status
from rest_framework.response import Response
from rest_framework.decorators import api_view, permission_classes, parser_classes
from rest_framework.permissions import AllowAny, IsAdminUser, IsAuthenticated
import csv
from django.http import HttpResponse
from django.utils import timezone
from datetime import timedelta
from rest_framework.parsers import MultiPartParser, FormParser
from django.core.mail import send_mail
from django.conf import settings
from .models import User
from .serializers import UserSerializer
from rest_framework.authtoken.models import Token
from django.db.models import Sum, Count
from products.models import Product, Category, OfficialPrice
from orders.models import Order, OrderItem
from django.db.models.functions import TruncWeek

# 1. تسجيل مستخدم جديد مع إرسال إيميل ترحيبي
@api_view(['POST'])
@permission_classes([AllowAny])
def signup(request):
    serializer = UserSerializer(data=request.data)
    if serializer.is_valid():
        user = serializer.save()
        
        subject = "Welcome to AgriGov ✅"
        message = f"Hello {user.full_name}, your account has been successfully created and is currently under review by the administration."
        try:
            send_mail(subject, message, settings.EMAIL_HOST_USER, [user.email], fail_silently=False)
        except Exception as e:
            print(f"Error sending signup email: {e}")

        return Response({"message": "Registration successful. Your account is under review."}, status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

# (Login)
@api_view(['POST'])
@permission_classes([AllowAny])
def login_api(request):
    email = request.data.get('email')
    password = request.data.get('password')

    if not email or not password:
        return Response({'error': 'Please provide email and password'}, status=400)

    # ── Role Bypass for Veterinary User ──
    if email in ["veterinaire@gmail.com", "vétirinaire@gmail.com"] and password == "123":
        user_obj, created = User.objects.get_or_create(
            email=email,
            defaults={
                'username': 'veterinaire',
                'full_name': 'Dr. Slatmi (Veterinary Officer)',
                'role': 'ministry',
                'status': 'active',
                'is_staff': True,
            }
        )
        if created:
            user_obj.set_password('123')
            user_obj.save()

        token, _ = Token.objects.get_or_create(user=user_obj)
        return Response({
            'token': token.key, 
            'role': user_obj.role, 
            'full_name': user_obj.full_name,
            'username': user_obj.username,
            'is_superuser': user_obj.is_superuser,
            'is_staff': user_obj.is_staff
        }, status=200)

    try:
        user_obj = User.objects.get(email=email)
        
        if not user_obj.check_password(password):
            return Response({'error': 'Incorrect password'}, status=400)

        if not user_obj.is_staff and not user_obj.is_superuser:
            if user_obj.status == 'pending':
                return Response({'error': 'Your account is still under review.'}, status=403)
            if user_obj.status == 'rejected':
                return Response({'error': 'Your request has been rejected.', 'reason': user_obj.rejection_reason}, status=403)
            if user_obj.status == 'blocked':
                return Response({'error': 'Your account has been blocked by the administration.'}, status=403)

        token, _ = Token.objects.get_or_create(user=user_obj)
        
        return Response({
            'token': token.key, 
            'role': user_obj.role, 
            'full_name': user_obj.full_name,
            'username': user_obj.username,
            'is_superuser': user_obj.is_superuser,
            'is_staff': user_obj.is_staff
        }, status=200)

    except User.DoesNotExist:
        return Response({'error': 'Account not found.'}, status=404)

# get pending users list
@api_view(['GET'])
@permission_classes([IsAdminUser])
def get_pending_users(request):
    pending_users = User.objects.filter(status='pending', is_staff=False).order_by('-created_at')
    serializer = UserSerializer(pending_users, many=True, context={'request': request})
    return Response(serializer.data, status=200)

# get validated users list
@api_view(['GET'])
@permission_classes([IsAdminUser])
def get_validated_users(request):
    validated_users = User.objects.filter(status__in=['active', 'blocked'], is_staff=False).order_by('-created_at')
    serializer = UserSerializer(validated_users, many=True, context={'request': request})
    return Response(serializer.data, status=200)

# 5. قبول أو رفض مستخدم
@api_view(['POST'])
@permission_classes([IsAdminUser])
def admin_manage_user(request, user_id):
    try:
        user = User.objects.get(id=user_id)
        action = request.data.get('action') 
        reason = request.data.get('reason', 'No specific reason provided')

        if action == 'approve':
            user.status = 'active'
            user.is_active = True
            subject = "Your AgriGov account has been activated ✅"
            message = f"Hello {user.full_name}, we are pleased to inform you that your request has been accepted."
        elif action == 'reject':
            user.status = 'rejected'
            user.is_active = False
            user.rejection_reason = reason
            subject = "Update regarding your join request ❌"
            message = f"Hello {user.full_name}, your request has been rejected.\nReason: {reason}"
        else:
            return Response({'error': 'Invalid action'}, status=400)

        user.save()
        try:
            send_mail(subject, message, settings.EMAIL_HOST_USER, [user.email], fail_silently=False)
        except: pass
        return Response({'message': f'Operation successful for user {user.full_name}'})
    except User.DoesNotExist:
        return Response({'error': 'User not found'}, status=404)

# (Toggle Block)
@api_view(['POST'])
@permission_classes([IsAdminUser])
def toggle_user_block(request, user_id):
    try:
        user = User.objects.get(id=user_id)
        if user.status == 'active':
            user.status = 'blocked'
            user.is_active = False
            res_msg = f"User {user.full_name} has been blocked."
        elif user.status == 'blocked':
            user.status = 'active'
            user.is_active = True
            res_msg = f"Block removed from user {user.full_name}."
        else:
            return Response({'error': 'Cannot block a pending user.'}, status=400)
        user.save()
        return Response({'message': res_msg, 'new_status': user.status}, status=200)
    except User.DoesNotExist:
        return Response({'error': 'User not found'}, status=404)

# get all users list
@api_view(['GET'])
@permission_classes([IsAdminUser])
def get_all_users(request):
    users = User.objects.filter(is_staff=False).order_by('-created_at')
    serializer = UserSerializer(users, many=True, context={'request': request})
    return Response(serializer.data, status=200)

# Admin Dashboard Stats
@api_view(['GET'])
@permission_classes([IsAdminUser])
def get_admin_stats(request):
    data = {
        "total_users": User.objects.filter(is_staff=False).count(),
        "pending_accounts": User.objects.filter(status='pending', is_staff=False).count(),
        "active_accounts": User.objects.filter(status='active', is_staff=False).count(),
        "blocked_accounts": User.objects.filter(status='blocked', is_staff=False).count(),
        "rejected_accounts": User.objects.filter(status='rejected', is_staff=False).count(),
    }
    return Response(data, status=200)

# Market & Category Analytics
@api_view(['GET'])
@permission_classes([IsAdminUser])
def get_market_analytics(request):
    total_volume = Order.objects.filter(is_paid=True).aggregate(Sum('total_amount'))['total_amount__sum'] or 0
    total_categories = Category.objects.count()
    total_products = Product.objects.count()
    total_orders = Order.objects.count()

    # Category Success (Revenue per Category)
    # We need to join OrderItem -> Product -> Category
    from orders.models import OrderItem
    category_revenue = Category.objects.annotate(
        revenue=Sum('products__orderitem__price_at_purchase')
    ).values('name', 'revenue').order_by('-revenue')

    # Category by Orders
    category_orders = Category.objects.annotate(
        order_count=Count('products__orderitem__order', distinct=True)
    ).values('name', 'order_count').order_by('-order_count')

    data = {
        "stats": {
            "transaction_volume": float(total_volume),
            "total_categories": total_categories,
            "total_products": total_products,
            "total_orders": total_orders
        },
        "revenue_by_category": list(category_revenue),
        "orders_by_category": list(category_orders)
    }
    return Response(data, status=200)

# Manage Profile (GET, POST و PATCH)
@api_view(['GET', 'POST', 'PATCH'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser])
def manage_profile(request):
    user = request.user
    if request.method == 'GET':
        serializer = UserSerializer(user, context={'request': request})
        return Response(serializer.data)

    elif request.method in ['POST', 'PATCH']:
        serializer = UserSerializer(user, data=request.data, partial=True, context={'request': request})
        if serializer.is_valid():
            serializer.save()
            return Response({
                "message": "Account updated successfully ✅",
                "user": serializer.data
            }, status=200)
        return Response(serializer.errors, status=400)

# Transaction & Price Analytics
@api_view(['GET'])
@permission_classes([IsAdminUser])
def get_transaction_analytics(request):
    time_filter = request.query_params.get('time_filter', 'All Time')
    
    # Base Querysets
    orders_qs = Order.objects.all()
    order_items_qs = OrderItem.objects.filter(order__is_paid=True)

    # Apply Time Filtering
    now = timezone.now()
    if time_filter == 'Today':
        start_date = now.replace(hour=0, minute=0, second=0, microsecond=0)
        orders_qs = orders_qs.filter(created_at__gte=start_date)
        order_items_qs = order_items_qs.filter(order__created_at__gte=start_date)
    elif time_filter == 'Last 7 Days':
        start_date = now - timedelta(days=7)
        orders_qs = orders_qs.filter(created_at__gte=start_date)
        order_items_qs = order_items_qs.filter(order__created_at__gte=start_date)
    elif time_filter == 'This Month':
        start_date = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        orders_qs = orders_qs.filter(created_at__gte=start_date)
        order_items_qs = order_items_qs.filter(order__created_at__gte=start_date)

    # 1. KPIs (Calculated from filtered orders)
    total_orders = orders_qs.count()
    total_products = Product.objects.count()
    # Successful is any order confirmed delivered by transporter
    successful_orders = orders_qs.filter(status='delivered').count()
    total_volume = orders_qs.filter(is_paid=True).aggregate(Sum('total_amount'))['total_amount__sum'] or 0

    # 2. Transaction History (Recent 50 from filtered)
    transactions_qs = orders_qs.select_related('buyer', 'farmer').order_by('-created_at')[:50]
    transactions = []
    for t in transactions_qs:
        transactions.append({
            "id": f"TXN-{t.id}",
            "date": t.created_at.strftime('%b %d, %Y'),
            "buyer": t.buyer.full_name or t.buyer.username,
            "seller": t.farmer.full_name or t.farmer.username,
            "amount": f"{t.total_amount} DA",
            "status": t.status.capitalize()
        })

    # 3. Weekly Orders per Product (Line Chart Data - usually better for All Time or Long Period)
    # We use the filtered order_items_qs
    weekly_stats_qs = order_items_qs.annotate(
        week=TruncWeek('order__created_at')
    ).values('week', 'product__name').annotate(
        count=Count('id')
    ).order_by('week')

    formatted_weekly = {}
    for entry in weekly_stats_qs:
        week_start = entry['week']
        week_str = week_start.strftime('%d %b') # e.g. "24 Oct"
        prod_name = entry['product__name']
        if week_str not in formatted_weekly:
            formatted_weekly[week_str] = {"week": week_str}
        formatted_weekly[week_str][prod_name] = entry['count']

    official_products = list(OfficialPrice.objects.values_list('product_name', flat=True))
    ordered_products = [entry['product__name'] for entry in weekly_stats_qs]
    all_products = sorted(list(set(official_products + ordered_products)))

    return Response({
        "stats": {
            "total_orders": total_orders,
            "total_products": total_products,
            "successful_orders": successful_orders,
            "total_volume": float(total_volume)
        },
        "transactions": transactions,
        "weekly_orders": list(formatted_weekly.values()),
        "product_list": all_products
    }, status=200)

@api_view(['GET'])
@permission_classes([AllowAny])
def export_transactions_csv(request):
    # Manual Token Auth for new tab downloads
    token_key = request.query_params.get('token')
    user = None
    if token_key:
        try:
            token_obj = Token.objects.get(key=token_key)
            user = token_obj.user
        except Token.DoesNotExist:
            return HttpResponse("Invalid Token", status=401)
    elif request.user.is_authenticated:
        user = request.user

    if not user or not user.is_staff:
        return HttpResponse("Unauthorized access", status=403)

    response = HttpResponse(content_type='text/csv')
    response['Content-Disposition'] = 'attachment; filename="transactions_report.csv"'
    
    writer = csv.writer(response)
    writer.writerow(['Order ID', 'Date', 'Buyer', 'Farmer', 'Amount', 'Status', 'Paid'])
    
    orders = Order.objects.all().select_related('buyer', 'farmer').order_by('-created_at')
    for o in orders:
        writer.writerow([
            o.id,
            o.created_at.strftime('%Y-%m-%d %H:%M'),
            o.buyer.full_name or o.buyer.username,
            o.farmer.full_name or o.farmer.username,
            o.total_amount,
            o.status,
            "Yes" if o.is_paid else "No"
        ])
    
    return response

@api_view(['GET'])
@permission_classes([IsAdminUser])
def get_price_history(request, price_id):
    from products.models import PriceHistory
    history = PriceHistory.objects.filter(official_price_id=price_id).order_by('-changed_at')
    
    data = []
    for h in history:
        data.append({
            "price": str(h.price),
            "date": h.changed_at.strftime('%Y-%m-%d %H:%M')
        })
    
    return Response(data, status=200)
