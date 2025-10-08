import React, { useState, useEffect, useRef } from 'react';
import './HealthcareBot.css';

const API_BASE = 'http://localhost:8000';

const RuralHealthcareBot = () => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [language, setLanguage] = useState('english');
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('chat');
  const [location, setLocation] = useState(null);
  const [hospitals, setHospitals] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [schemes, setSchemes] = useState([]);
  const [reminders, setReminders] = useState([]);
  
  const [isListening, setIsListening] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  
  const [showReminderForm, setShowReminderForm] = useState(false);
  const [reminderData, setReminderData] = useState({
    medicine_name: '',
    dosage: '',
    times: ['09:00 AM'],
    duration_days: 7
  });
  
  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setLocation({ lat: pos.coords.latitude, lon: pos.coords.longitude })
      );
    }
  }, []);

  const startVoiceInput = () => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = new SpeechRecognition();
      
      recognition.continuous = false;
      recognition.interimResults = false;
      
      const langCodes = {
        'english': 'en-IN',
        'hindi': 'hi-IN',
        'marathi': 'mr-IN'
      };
      recognition.lang = langCodes[language] || 'en-IN';

      recognition.onstart = () => setIsListening(true);
      
      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        setInput(transcript);
        setIsListening(false);
        
        if (voiceEnabled) {
          setTimeout(() => sendMessage(transcript), 500);
        }
      };

      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => setIsListening(false);

      recognitionRef.current = recognition;
      recognition.start();
    } else {
      alert('Voice recognition not supported in this browser');
    }
  };

  const speakResponse = (text) => {
    if (!voiceEnabled) return;
    
    if ('speechSynthesis' in window) {
      speechSynthesis.cancel();
      
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.8;
      utterance.pitch = 1;
      utterance.volume = 0.8;
      
      const langCodes = {
        'english': 'en-IN',
        'hindi': 'hi-IN',
        'marathi': 'mr-IN'
      };
      utterance.lang = langCodes[language] || 'en-IN';
      
      utterance.onend = () => {
        if (voiceEnabled && !loading) {
          setTimeout(() => startVoiceInput(), 1000);
        }
      };
      
      speechSynthesis.speak(utterance);
    }
  };

  const sendMessage = async (messageText = null) => {
    const messageToSend = messageText || input;
    if (!messageToSend.trim()) return;

    const userMsg = { text: messageToSend, sender: 'user', timestamp: new Date() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const response = await fetch(`${API_BASE}/health-query`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: messageToSend,
          language: language,
          location: location,
          user_id: 'demo_user'
        })
      });

      const data = await response.json();
      
      setMessages(prev => [...prev, {
        text: data.response,
        sender: 'bot',
        urgency: data.urgency,
        action: data.action,
        hospitals: data.nearby_hospitals,
        timestamp: new Date()
      }]);
      
      speakResponse(data.response);
    } catch (error) {
      const errorMsg = {
        text: 'Connection error. For emergency call 108.',
        sender: 'bot',
        urgency: 'critical'
      };
      setMessages(prev => [...prev, errorMsg]);
      speakResponse(errorMsg.text);
    }
    setLoading(false);
  };

  const fetchReminders = async () => {
    try {
      const response = await fetch(`${API_BASE}/get-medicine-reminders/demo_user`);
      const data = await response.json();
      setReminders(data.reminders || []);
    } catch (error) {
      setReminders([]);
    }
  };

  const setMedicineReminder = async () => {
    try {
      const response = await fetch(`${API_BASE}/set-medicine-reminder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: 'demo_user',
          ...reminderData,
          language: language
        })
      });
      const data = await response.json();
      alert(data.message);
      setShowReminderForm(false);
      setReminderData({ medicine_name: '', dosage: '', times: ['09:00 AM'], duration_days: 7 });
      fetchReminders();
    } catch (error) {
      alert('Failed to set reminder');
    }
  };

  const fetchHospitals = async () => {
    try {
      const response = await fetch(`${API_BASE}/hospitals-nearby`);
      const data = await response.json();
      setHospitals(data.hospitals || []);
    } catch (error) {
      setHospitals([]);
    }
  };

  const fetchDoctors = async () => {
    try {
      const response = await fetch(`${API_BASE}/doctors-available?language=${language}`);
      const data = await response.json();
      setDoctors(data.doctors || []);
    } catch (error) {
      setDoctors([]);
    }
  };

  const fetchSchemes = async () => {
    try {
      const response = await fetch(`${API_BASE}/health-schemes`);
      const data = await response.json();
      setSchemes(data.schemes || []);
    } catch (error) {
      setSchemes([]);
    }
  };

  const bookConsultation = async () => {
    try {
      const response = await fetch(`${API_BASE}/book-teleconsult`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: 'demo_user',
          symptoms: 'As discussed',
          preferred_time: 'earliest',
          language: language
        })
      });
      const data = await response.json();
      alert(data.message);
    } catch (error) {
      alert('Booking failed');
    }
  };

  const getTranslation = (key) => {
    const translations = {
      chat: { english: 'Chat', hindi: 'चैट', marathi: 'चॅट' },
      hospitals: { english: 'Hospitals', hindi: 'अस्पताल', marathi: 'रुग्णालये' },
      doctors: { english: 'Doctors', hindi: 'डॉक्टर', marathi: 'डॉक्टर' },
      schemes: { english: 'Schemes', hindi: 'योजनाएं', marathi: 'योजना' },
      reminders: { english: 'Medicine', hindi: 'दवा', marathi: 'औषध' },
      send: { english: 'Send', hindi: 'भेजें', marathi: 'पाठवा' },
      emergency: { english: 'Emergency 108', hindi: 'आपातकाल 108', marathi: 'आपत्कालीन 108' },
      voiceMode: { english: 'Voice', hindi: 'वॉइस', marathi: 'आवाज' }
    };
    return translations[key]?.[language] || translations[key]?.english || key;
  };

  return (
    <div className="healthcare-app">
      <div className="header">
        <div className="header-content">
          <div className="header-left">
            <h1>🏥 Rural Healthcare AI</h1>
            <p className="subtitle">Free healthcare guidance in your language</p>
          </div>
          <div className="header-right">
            <select 
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="language-select"
            >
              <option value="english">English</option>
              <option value="hindi">हिंदी</option>
              <option value="marathi">मराठी</option>
            </select>
            <button 
              onClick={() => setVoiceEnabled(!voiceEnabled)}
              className={`voice-toggle ${voiceEnabled ? 'active' : ''}`}
            >
              {voiceEnabled ? '🔊' : '🔇'} {getTranslation('voiceMode')}
            </button>
            <button 
              onClick={() => window.open('tel:108')}
              className="emergency-btn"
            >
              🚨 {getTranslation('emergency')}
            </button>
          </div>
        </div>
      </div>

      <div className="tabs-container">
        <div className="tabs">
          <button onClick={() => setActiveTab('chat')} className={`tab ${activeTab === 'chat' ? 'active' : ''}`}>
            💬 {getTranslation('chat')}
          </button>
          <button onClick={() => { setActiveTab('hospitals'); fetchHospitals(); }} className={`tab ${activeTab === 'hospitals' ? 'active' : ''}`}>
            🏥 {getTranslation('hospitals')}
          </button>
          <button onClick={() => { setActiveTab('doctors'); fetchDoctors(); }} className={`tab ${activeTab === 'doctors' ? 'active' : ''}`}>
            👨‍⚕️ {getTranslation('doctors')}
          </button>
          <button onClick={() => { setActiveTab('schemes'); fetchSchemes(); }} className={`tab ${activeTab === 'schemes' ? 'active' : ''}`}>
            📋 {getTranslation('schemes')}
          </button>
          <button onClick={() => { setActiveTab('reminders'); fetchReminders(); }} className={`tab ${activeTab === 'reminders' ? 'active' : ''}`}>
            💊 {getTranslation('reminders')}
          </button>
        </div>
      </div>

      <div className="main-content">
        {activeTab === 'chat' && (
          <div className="chat-container">
            <div className="disclaimer">
              <p>⚠️ PROTOTYPE DEMO - Medical content requires professional verification. Always consult qualified doctors.</p>
            </div>

            <div className="messages-area">
              {messages.length === 0 && (
                <div className="welcome-screen">
                  <div className="welcome-icon">🏥</div>
                  <h3>
                    {language === 'hindi' ? 'नमस्ते! मैं आपकी स्वास्थ्य सहायता के लिए हूं' 
                    : language === 'marathi' ? 'नमस्कार! मी तुमच्या आरोग्याच्या मदतीसाठी आहे'
                    : 'Hello! I\'m here to help with your health concerns'}
                  </h3>
                  <p>
                    {language === 'hindi' ? 'अपने लक्षण बताएं या माइक बटन दबाएं' 
                    : language === 'marathi' ? 'तुमची लक्षणे सांगा किंवा माइक बटण दाबा'
                    : 'Describe symptoms or press mic button'}
                  </p>
                  {voiceEnabled && (
                    <div className="voice-hint">
                      🎤 {language === 'hindi' ? 'वॉइस मोड सक्रिय - माइक दबाएं और बोलें'
                      : language === 'marathi' ? 'आवाज मोड सक्रिय - माइक दाबा आणि बोला'
                      : 'Voice mode active - press mic and speak'}
                    </div>
                  )}
                  <div className="quick-buttons">
                    <button onClick={() => setInput(language === 'hindi' ? 'मुझे बुखार है' : language === 'marathi' ? 'मला ताप आहे' : 'I have fever')}>
                      🤒 {language === 'hindi' ? 'बुखार' : language === 'marathi' ? 'ताप' : 'Fever'}
                    </button>
                    <button onClick={() => setInput(language === 'hindi' ? 'पेट में दर्द' : language === 'marathi' ? 'पोटात दुखते' : 'Stomach pain')}>
                      😣 {language === 'hindi' ? 'पेट दर्द' : language === 'marathi' ? 'पोट दुखी' : 'Stomach'}
                    </button>
                    <button onClick={() => setInput(language === 'hindi' ? 'खांसी जुकाम' : language === 'marathi' ? 'खोकला सर्दी' : 'Cough cold')}>
                      🤧 {language === 'hindi' ? 'खांसी' : language === 'marathi' ? 'खोकला' : 'Cough'}
                    </button>
                    <button onClick={() => setInput(language === 'hindi' ? 'सिर दर्द' : language === 'marathi' ? 'डोकेदुखी' : 'Headache')}>
                      😖 {language === 'hindi' ? 'सिरदर्द' : language === 'marathi' ? 'डोके' : 'Head'}
                    </button>
                  </div>
                </div>
              )}

              {messages.map((msg, idx) => (
                <div key={idx} className={`message ${msg.sender}`}>
                  <div className={`message-bubble ${msg.urgency === 'critical' ? 'critical' : ''}`}>
                    <p>{msg.text}</p>
                    
                    {msg.action === 'call_108' && (
                      <button onClick={() => window.open('tel:108')} className="action-btn emergency">
                        📞 Call 108
                      </button>
                    )}
                    
                    {msg.action === 'book_consult' && (
                      <button onClick={() => setActiveTab('doctors')} className="action-btn consult">
                        📅 Book Doctor
                      </button>
                    )}
                    
                    {msg.hospitals && msg.hospitals.length > 0 && (
                      <div className="hospitals-info">
                        <p className="hospitals-title">🏥 Nearby:</p>
                        {msg.hospitals.slice(0, 2).map((h, i) => (
                          <div key={i} className="hospital-item">
                            <p className="hospital-name">{h.name}</p>
                            <p className="hospital-details">{h.distance}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
              
              {loading && (
                <div className="message bot">
                  <div className="message-bubble">
                    <div className="typing-indicator">
                      <span></span>
                      <span></span>
                      <span></span>
                    </div>
                  </div>
                </div>
              )}
              
              <div ref={messagesEndRef} />
            </div>

            <div className="input-area">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
                placeholder={language === 'hindi' ? 'लक्षण बताएं...' : language === 'marathi' ? 'लक्षणे सांगा...' : 'Describe symptoms...'}
                className="message-input"
              />
              <button onClick={startVoiceInput} className={`voice-btn ${isListening ? 'listening' : ''}`} disabled={loading}>
                {isListening ? '🔴' : '🎤'}
              </button>
              <button onClick={() => sendMessage()} disabled={loading || !input.trim()} className="send-btn">
                {getTranslation('send')}
              </button>
            </div>
          </div>
        )}

        {activeTab === 'reminders' && (
          <div className="content-card">
            <h2>💊 {language === 'hindi' ? 'दवा रिमाइंडर' : language === 'marathi' ? 'औषध रिमाइंडर' : 'Medicine Reminders'}</h2>
            <p className="card-subtitle">
              {language === 'hindi' ? 'अपनी दवा कभी न भूलें' 
              : language === 'marathi' ? 'तुमचे औषध कधीही विसरू नका'
              : 'Never miss your medicine'}
            </p>
            
            <button onClick={() => setShowReminderForm(!showReminderForm)} className="add-reminder-btn">
              {showReminderForm ? '❌ Cancel' : '+ Add Reminder'}
            </button>

            {showReminderForm && (
              <div className="reminder-form">
                <input
                  type="text"
                  placeholder={language === 'hindi' ? 'दवा का नाम' : language === 'marathi' ? 'औषधाचे नाव' : 'Medicine name'}
                  value={reminderData.medicine_name}
                  onChange={(e) => setReminderData({...reminderData, medicine_name: e.target.value})}
                  className="form-input"
                />
                <input
                  type="text"
                  placeholder={language === 'hindi' ? 'खुराक' : language === 'marathi' ? 'डोस' : 'Dosage'}
                  value={reminderData.dosage}
                  onChange={(e) => setReminderData({...reminderData, dosage: e.target.value})}
                  className="form-input"
                />
                <select
                  value={reminderData.times[0]}
                  onChange={(e) => setReminderData({...reminderData, times: [e.target.value]})}
                  className="form-input"
                >
                  <option value="09:00 AM">9:00 AM</option>
                  <option value="02:00 PM">2:00 PM</option>
                  <option value="09:00 PM">9:00 PM</option>
                </select>
                <input
                  type="number"
                  placeholder={language === 'hindi' ? 'दिन' : language === 'marathi' ? 'दिवस' : 'Days'}
                  value={reminderData.duration_days}
                  onChange={(e) => setReminderData({...reminderData, duration_days: parseInt(e.target.value)})}
                  className="form-input"
                />
                <button onClick={setMedicineReminder} className="submit-reminder-btn">
                  {language === 'hindi' ? 'रिमाइंडर सेट करें' : language === 'marathi' ? 'रिमाइंडर सेट करा' : 'Set Reminder'}
                </button>
              </div>
            )}

            <div className="items-list">
              {(reminders || []).map((reminder, idx) => (
                <div key={idx} className="reminder-card">
                  <h3>{reminder.medicine_name}</h3>
                  <p>{language === 'hindi' ? 'खुराक' : language === 'marathi' ? 'डोस' : 'Dosage'}: {reminder.dosage}</p>
                  <p>{language === 'hindi' ? 'समय' : language === 'marathi' ? 'वेळ' : 'Times'}: {reminder.times.join(', ')}</p>
                  <p>{language === 'hindi' ? 'अवधि' : language === 'marathi' ? 'कालावधी' : 'Duration'}: {reminder.duration_days} {language === 'hindi' ? 'दिन' : language === 'marathi' ? 'दिवस' : 'days'}</p>
                </div>
              ))}
              {(!reminders || reminders.length === 0) && (
                <p style={{textAlign: 'center', color: '#666', padding: '2rem'}}>
                  {language === 'hindi' ? 'कोई रिमाइंडर नहीं' 
                  : language === 'marathi' ? 'रिमाइंडर नाही'
                  : 'No reminders set'}
                </p>
              )}
            </div>
          </div>
        )}

        {activeTab === 'hospitals' && (
          <div className="content-card">
            <h2>🏥 {getTranslation('hospitals')}</h2>
            <div className="items-list">
              {(hospitals || []).map((hospital, idx) => (
                <div key={idx} className="hospital-card">
                  <div className="hospital-info">
                    <h3>{hospital.name}</h3>
                    <p>{hospital.distance}</p>
                  </div>
                  <button onClick={() => window.open(`tel:${hospital.phone}`)} className="call-btn">📞</button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'doctors' && (
          <div className="content-card">
            <h2>👨‍⚕️ {getTranslation('doctors')}</h2>
            <div className="items-list">
              {(doctors || []).map((doctor, idx) => (
                <div key={idx} className="doctor-card">
                  <h3>{doctor.name}</h3>
                  <p>{doctor.specialization}</p>
                  <button onClick={bookConsultation} className="book-btn">Book</button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'schemes' && (
          <div className="content-card">
            <h2>📋 {getTranslation('schemes')}</h2>
            <div className="items-list">
              {(schemes || []).map((scheme, idx) => (
                <div key={idx} className="scheme-card">
                  <h3>{scheme.name}</h3>
                  <p>{scheme.coverage}</p>
                  <button onClick={() => window.open(`tel:${scheme.helpline}`)} className="helpline-btn">
                    📞 {scheme.helpline}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="footer">
        <p>
          {language === 'hindi' ? 'आपातकाल में 108 कॉल करें'
          : language === 'marathi' ? 'आपत्कालीन 108 कॉल करा'
          : 'Emergency call 108'}
        </p>
      </div>
    </div>
  );
};

export default RuralHealthcareBot;
