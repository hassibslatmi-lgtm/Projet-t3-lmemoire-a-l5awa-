from django.urls import path
from . import views

urlpatterns = [
    path('signup/', views.signup, name='signup'),#signup Api (transporter,farmer,buyer)
    path('login/', views.login_api, name='login'),  #login Api (transporter,farmer,buyer)
    
    # (Admin Panel)
    path('admin/pending/', views.get_pending_users, name='get-pending'), #liste of users pending 
    path('admin/validated/', views.get_validated_users, name='get-validated'),#liste of users validated
    path('admin/manage/<int:user_id>/', views.admin_manage_user, name='manage-new-user'), #validate or reject new users
    path('admin/toggle-block/<int:user_id>/', views.toggle_user_block, name='toggle-block'),#blocked or unblock active usres
    path('admin/all/', views.get_all_users, name='get-all-users'),#liste of all users
    path('admin/stats/', views.get_admin_stats, name='admin-stats'),#statistics for admin dashbord Account
    path('admin/market-analytics/', views.get_market_analytics, name='get-market-analytics'),
    path('admin/transaction-analytics/', views.get_transaction_analytics, name='get-transaction-analytics'),
    path('admin/export-transactions/', views.export_transactions_csv, name='export-transactions'),
    path('admin/price-history/<int:price_id>/', views.get_price_history, name='price-history'),
    path('profile/manage/', views.manage_profile, name='manage_profile'), #manage Profile
]