from rest_framework import generics, permissions, status
from rest_framework.response import Response
from .models import Complaint
from .serializers import ComplaintSerializer

class ComplaintListCreateView(generics.ListCreateAPIView):
    serializer_class = ComplaintSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.role == 'admin' or user.is_staff:
            return Complaint.objects.all().order_by('-created_at')
        return Complaint.objects.filter(sender=user).order_by('-created_at')

    def perform_create(self, serializer):
        serializer.save(sender=self.request.user)

class ComplaintResolveView(generics.UpdateAPIView):
    queryset = Complaint.objects.all()
    serializer_class = ComplaintSerializer
    permission_classes = [permissions.IsAuthenticated]

    def update(self, request, *args, **kwargs):
        user = request.user
        if user.role != 'admin' and not user.is_staff:
            return Response({"error": "Only administrators can resolve complaints."}, status=status.HTTP_403_FORBIDDEN)
        
        instance = self.get_object()
        instance.status = request.data.get('status', 'Resolved')
        instance.admin_response = request.data.get('admin_response', instance.admin_response)
        instance.save()
        
        serializer = self.get_serializer(instance)
        return Response(serializer.data)
