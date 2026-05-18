import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  Animated,
  Easing,
  Alert,
  Modal,
  ActivityIndicator
} from 'react-native';
import { Audio } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../theme/colors';
import Svg, { Rect, Circle, Path } from 'react-native-svg';
import { chatWithAI, transcribeAudio } from '../api';
import { useAuth } from '../context/AuthContext';
import * as WebBrowser from 'expo-web-browser';
import { WebView } from 'react-native-webview';

const FarmerBotIcon = ({ size = 24, color = "#FFF" }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x="5" y="10" width="14" height="10" rx="2" stroke={color} strokeWidth="2" />
    <Circle cx="9" cy="14" r="1.5" fill={color} />
    <Circle cx="15" cy="14" r="1.5" fill={color} />
    <Path d="M9 18h6" stroke={color} strokeWidth="2" strokeLinecap="round" />
    <Path d="M2 10h20" stroke="#d97706" strokeWidth="2" strokeLinecap="round" />
    <Path d="M4 10h16M7 10l1-5h8l1 5" stroke="#d97706" strokeWidth="2" fill="#fcd34d" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

export default function ChatWidget() {
  const { userInfo } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: '1',
      sender: 'bot',
      text: userInfo?.role === 'farmer' 
        ? `Hello ${userInfo?.full_name?.split(' ')[0] || 'Farmer'}! I am AgriBot. Need help with weather forecasts, market prices, or logistics?`
        : 'Hello! I am AgriBot, your smart assistant. How can I help you today?',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [recording, setRecording] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [currentLang, setCurrentLang] = useState('ar-DZ'); // ar-DZ, fr-FR, en-US
  const [webViewKey, setWebViewKey] = useState(0);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const recognitionRef = useRef(null);
  const webViewRef = useRef(null);
  const flatListRef = useRef(null);

  useEffect(() => {
    if (Platform.OS === 'web') {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRecognition) {
        recognitionRef.current = new SpeechRecognition();
        recognitionRef.current.continuous = false; // Optimized for Mobile Chrome
        recognitionRef.current.interimResults = true;
        recognitionRef.current.lang = currentLang;

        recognitionRef.current.onresult = (event) => {
          let interimTranscript = '';
          let finalTranscript = '';

          for (let i = event.resultIndex; i < event.results.length; ++i) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              finalTranscript += transcript;
            } else {
              interimTranscript += transcript;
            }
          }
          
          // Real-time population
          if (finalTranscript) {
            setInput(prev => prev + finalTranscript);
          }
          // Note: Interim results can be displayed elsewhere if needed
        };

        recognitionRef.current.onend = () => setIsRecording(false);
        recognitionRef.current.onerror = () => setIsRecording(false);
      }
    }
  }, []);

  // Update language dynamically
  useEffect(() => {
    if (recognitionRef.current) {
      recognitionRef.current.lang = currentLang;
    }
  }, [currentLang]);

  const cycleLanguage = () => {
    const langs = ['ar-DZ', 'fr-FR', 'en-US'];
    const nextIndex = (langs.indexOf(currentLang) + 1) % langs.length;
    setCurrentLang(langs[nextIndex]);
  };

  useEffect(() => {
    if (isRecording) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.5,
            duration: 500,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 500,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      pulseAnim.setValue(1);
    }
  }, [isRecording]);

  const toggleListening = async () => {
    if (isRecording) {
      if (Platform.OS === 'web') {
        recognitionRef.current?.stop();
      } else {
        webViewRef.current?.injectJavaScript('window.stopRecognition();');
      }
      setIsRecording(false);
    } else {
      if (Platform.OS === 'web') {
        if (!recognitionRef.current) {
          Alert.alert("Error", "Speech recognition not supported in this browser.");
          return;
        }
        recognitionRef.current.lang = currentLang;
        setInput('');
        recognitionRef.current.start();
        setIsRecording(true);
      } else {
        // Native: Use WebView Bridge
        setInput('');
        setIsRecording(true);
        webViewRef.current?.injectJavaScript(`window.startRecognition("${currentLang}");`);
      }
    }
  };

  const handleWebViewMessage = (event) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'transcript') {
        setInput(prev => prev + data.text);
      } else if (data.type === 'error') {
        console.error('WebView Speech Error:', data.message);
        setIsRecording(false);
      } else if (data.type === 'end') {
        setIsRecording(false);
      }
    } catch (e) {
      console.error('WebView Message Parse Error:', e);
    }
  };

  const webViewHtml = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
      </head>
      <body>
        <script>
          const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
          let recognition;

          if (SpeechRecognition) {
            recognition = new SpeechRecognition();
            recognition.continuous = false;
            recognition.interimResults = true;

            recognition.onresult = (event) => {
              let finalTranscript = '';
              for (let i = event.resultIndex; i < event.results.length; ++i) {
                if (event.results[i].isFinal) {
                  finalTranscript += event.results[i][0].transcript;
                }
              }
              if (finalTranscript) {
                window.ReactNativeWebView.postMessage(JSON.stringify({
                  type: 'transcript',
                  text: finalTranscript
                }));
              }
            };

            recognition.onend = () => {
              window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'end' }));
            };

            recognition.onerror = (event) => {
              window.ReactNativeWebView.postMessage(JSON.stringify({
                type: 'error',
                message: event.error
              }));
            };
          }

          window.startRecognition = (lang) => {
            if (recognition) {
              recognition.lang = lang;
              recognition.start();
            }
          };

          window.stopRecognition = () => {
            if (recognition) {
              recognition.stop();
            }
          };
        </script>
      </body>
    </html>
  `;

  const handleAutoSendMessage = async (text) => {
    const userMsg = { id: Date.now().toString(), sender: 'user', text };
    setMessages(prev => [...prev, userMsg]);
    
    try {
      const history = messages.slice(-5).map(m => ({
        role: m.sender === 'user' ? 'user' : 'assistant',
        content: m.text
      }));
      const response = await chatWithAI(text, history);
      const botMsg = {
        id: (Date.now() + 1).toString(),
        sender: 'bot',
        text: response.response,
        checkout_url: response.checkout_url
      };
      setMessages(prev => [...prev, botMsg]);
    } catch (error) {
      console.error('Auto send error:', error);
    }
  };

  const sendMessage = async () => {
    if (!input.trim() || loading) return;

    const userMsg = {
      id: Date.now().toString(),
      sender: 'user',
      text: input.trim(),
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const history = messages.slice(-5).map(m => ({
        role: m.sender === 'user' ? 'user' : 'assistant',
        content: m.text
      }));

      const response = await chatWithAI(userMsg.text, history);
      
      const botMsg = {
        id: (Date.now() + 1).toString(),
        sender: 'bot',
        text: response.response,
        checkout_url: response.checkout_url
      };
      setMessages(prev => [...prev, botMsg]);
    } catch (error) {
      console.error('Chat error:', error);
      const errorMsg = {
        id: (Date.now() + 1).toString(),
        sender: 'bot',
        text: 'Connection Failed. Please ensure your computer and phone are on the same Wi-Fi and the backend is running on 192.168.1.8.',
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (flatListRef.current && messages.length > 0) {
      setTimeout(() => flatListRef.current.scrollToEnd({ animated: true }), 100);
    }
  }, [messages, isOpen]);

  const renderMessage = ({ item }) => (
    <View style={[
      styles.messageWrapper,
      item.sender === 'user' ? styles.userMessageWrapper : styles.botMessageWrapper
    ]}>
      <View style={[
        styles.messageBubble,
        item.sender === 'user' ? styles.userBubble : styles.botBubble
      ]}>
        <Text style={[
          styles.messageText,
          item.sender === 'user' ? styles.userText : styles.botText
        ]}>
          {item.text}
        </Text>
        
        {item.checkout_url && (
          <TouchableOpacity 
            style={styles.payBtn}
            onPress={() => WebBrowser.openBrowserAsync(item.checkout_url)}
          >
            <Ionicons name="card-outline" size={18} color="#FFF" />
            <Text style={styles.payBtnText}>Complete Payment</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  return (
    <>
      {/* Floating Action Button */}
      <TouchableOpacity 
        style={styles.fab} 
        onPress={() => setIsOpen(true)}
        activeOpacity={0.8}
      >
        <FarmerBotIcon size={32} />
        <View style={styles.badge} />
      </TouchableOpacity>

      {/* Chat Modal */}
      <Modal
        visible={isOpen}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setIsOpen(false)}
      >
        <SafeAreaView style={styles.modalContainer}>
          <KeyboardAvoidingView 
            style={{ flex: 1 }} 
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
          >
            {/* Header */}
            <View style={styles.header}>
              <View style={styles.headerLeft}>
                <View style={styles.headerIconContainer}>
                  <FarmerBotIcon size={24} />
                  <View style={styles.onlineStatus} />
                </View>
                <View>
                  <Text style={styles.headerTitle}>AgriBot</Text>
                  <Text style={styles.headerSubtitle}>AI Assistant</Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setIsOpen(false)} style={styles.closeButton}>
                <Ionicons name="chevron-down" size={28} color="#FFF" />
              </TouchableOpacity>
            </View>

            {/* Chat Content */}
            <FlatList
              ref={flatListRef}
              data={messages}
              keyExtractor={item => item.id}
              renderItem={renderMessage}
              contentContainerStyle={styles.listContent}
              ListFooterComponent={(loading || transcribing) && (
                <View style={styles.loadingBubble}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <ActivityIndicator size="small" color={Colors.primary} />
                    {transcribing && (
                      <Text style={{ fontSize: 12, color: '#64748B', fontStyle: 'italic' }}>
                        AgriBot is listening/transcribing...
                      </Text>
                    )}
                  </View>
                </View>
              )}
            />

            {/* Input Area */}
            <View style={styles.inputContainer}>
              <View style={{ alignItems: 'center' }}>
                <TouchableOpacity 
                  style={[styles.micButton, isRecording && styles.micButtonActive]}
                  onPress={toggleListening}
                >
                  {isRecording ? (
                    <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
                      <Ionicons name="mic" size={24} color="#EF4444" />
                    </Animated.View>
                  ) : (
                    <Ionicons name="mic-outline" size={24} color={Colors.primary} />
                  )}
                </TouchableOpacity>
                <TouchableOpacity 
                  onPress={cycleLanguage} 
                  style={[styles.langBadge, { backgroundColor: isRecording ? '#CBD5E1' : Colors.primary }]}
                  disabled={isRecording}
                >
                  <Text style={styles.langText}>
                    {currentLang === 'ar-DZ' ? 'AR' : currentLang === 'fr-FR' ? 'FR' : 'EN'}
                  </Text>
                </TouchableOpacity>
              </View>

              <TextInput
                style={styles.textInput}
                placeholder={isRecording ? "Listening..." : "Ask AgriBot something..."}
                value={input}
                onChangeText={setInput}
                multiline
              />
              <TouchableOpacity 
                style={[styles.sendButton, !input.trim() && styles.sendButtonDisabled]} 
                onPress={sendMessage}
                disabled={!input.trim() || loading}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#FFF" />
                ) : (
                  <Ionicons name="send" size={20} color="#FFF" />
                )}
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>

        {/* Hidden WebView Bridge for Free STT on Native */}
        {Platform.OS !== 'web' && (
          <View style={{ height: 0, width: 0, opacity: 0 }}>
            <WebView
              ref={webViewRef}
              key={webViewKey}
              source={{ html: webViewHtml }}
              onMessage={handleWebViewMessage}
              javaScriptEnabled={true}
              originWhitelist={['*']}
            />
          </View>
        )}
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    bottom: 30,
    right: 20,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 10,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    zIndex: 999,
  },
  badge: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#EF4444',
    borderWidth: 2,
    borderColor: '#FFF',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  onlineStatus: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#4ADE80',
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  headerTitle: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '800',
  },
  headerSubtitle: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 12,
    fontWeight: '600',
  },
  closeButton: {
    padding: 4,
  },
  listContent: {
    padding: 20,
    paddingBottom: 40,
  },
  messageWrapper: {
    marginBottom: 15,
    flexDirection: 'row',
  },
  userMessageWrapper: {
    justifyContent: 'flex-end',
  },
  botMessageWrapper: {
    justifyContent: 'flex-start',
  },
  messageBubble: {
    maxWidth: '85%',
    padding: 12,
    borderRadius: 18,
  },
  userBubble: {
    backgroundColor: Colors.primary,
    borderBottomRightRadius: 4,
  },
  botBubble: {
    backgroundColor: '#FFF',
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  messageText: {
    fontSize: 15,
    lineHeight: 20,
  },
  userText: {
    color: '#FFF',
    fontWeight: '500',
  },
  botText: {
    color: '#1E293B',
    fontWeight: '500',
  },
  payBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#10B981',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginTop: 10,
    gap: 8,
  },
  payBtnText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700',
  },
  loadingBubble: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFF',
    padding: 12,
    borderRadius: 18,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 15,
  },
  inputContainer: {
    padding: 12,
    backgroundColor: '#FFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  micButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  langBadge: {
    marginTop: 6,
    backgroundColor: Colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    minWidth: 40,
    alignItems: 'center',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 1.41,
    elevation: 2,
  },
  langText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: 'bold',
  },
  micButtonActive: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#EF4444',
  },
  textInput: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 10,
    maxHeight: 100,
    fontSize: 15,
    color: '#1E293B',
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: '#CBD5E1',
  },
});
