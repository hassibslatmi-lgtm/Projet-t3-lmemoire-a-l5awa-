from rest_framework import serializers
from .models import Complaint

class ComplaintSerializer(serializers.ModelSerializer):
    sender_name = serializers.ReadOnlyField(source='sender.full_name')
    sender_role = serializers.ReadOnlyField(source='sender.role')

    class Meta:
        model = Complaint
        fields = ['id', 'sender', 'sender_name', 'sender_role', 'subject', 'description', 'status', 'admin_response', 'created_at']
        read_only_fields = ['sender', 'status', 'admin_response', 'created_at']

    def create(self, validated_data):
        # Automatically set the sender as the currently logged-in user
        validated_data['sender'] = self.context['request'].user
        return super().create(validated_data)
