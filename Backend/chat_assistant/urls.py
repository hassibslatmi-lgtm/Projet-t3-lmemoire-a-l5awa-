from django.urls import path
from .views import ChatView, TranscribeView

urlpatterns = [
    path('', ChatView.as_view(), name='agribot_chat'),
    path('transcribe/', TranscribeView.as_view(), name='agribot_transcribe'),
]

