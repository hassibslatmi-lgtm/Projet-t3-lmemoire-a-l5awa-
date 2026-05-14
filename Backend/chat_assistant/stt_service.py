import os
import requests
from django.conf import settings

# Use OPENAI_API_KEY from environment
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")

def transcribe_audio(audio_file_path):
    """
    Transcribes audio file using OpenAI Whisper API.
    """
    if not OPENAI_API_KEY:
        return "ERROR_MISSING_KEY"

    url = "https://api.openai.com/v1/audio/transcriptions"
    
    headers = {
        "Authorization": f"Bearer {OPENAI_API_KEY}"
    }
    
    files = {
        "file": open(audio_file_path, "rb"),
        "model": (None, "whisper-1"),
        "language": (None, "ar") 
    }
    
    try:
        response = requests.post(url, headers=headers, files=files, timeout=30)
        
        if response.status_code == 401:
            return "ERROR_UNAUTHORIZED"
            
        response.raise_for_status()
        return response.json().get("text", "")
    except Exception as e:
        print(f"Transcription Error: {e}")
        return "ERROR_API_FAILED"

