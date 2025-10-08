# Complete Rural Healthcare AI Bot - Fixed Version
# Voice processing happens in browser - backend only handles text
# WARNING: PROTOTYPE - Medical content requires professional verification

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Dict, List, Optional
from datetime import datetime, timedelta
import httpx
import random
import uuid

app = FastAPI(title="Rural Healthcare AI Bot", version="2.0.1")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Models
class HealthQuery(BaseModel):
    message: str
    language: Optional[str] = "english"
    location: Optional[Dict] = None
    user_id: Optional[str] = "demo_user"

class TeleConsultBooking(BaseModel):
    user_id: str
    symptoms: str
    preferred_time: str
    language: str

class MedicineReminder(BaseModel):
    user_id: str
    medicine_name: str
    dosage: str
    times: List[str]
    duration_days: int
    language: Optional[str] = "english"

# Enhanced medical knowledge base with Marathi
medical_knowledge_base = {
    "emergency": {
        "chest_pain": {
            "english": "🚨 EMERGENCY: Call 108 immediately. Sit down, stay calm, loosen tight clothing. Chew aspirin (if available and not allergic).",
            "hindi": "🚨 आपातकाल: तुरंत 108 पर कॉल करें। बैठ जाएं, शांत रहें, कपड़े ढीले करें। एस्पिरिन चबाएं (यदि उपलब्ध हो)।",
            "marathi": "🚨 आपत्कालीन: ताबडतोब 108 वर कॉल करा. बसा, शांत राहा, कपडे सैल करा. एस्पिरिन चावा (उपलब्ध असल्यास)।",
            "urgency": "critical",
            "action": "call_108"
        },
        "breathing": {
            "english": "🚨 EMERGENCY: Call 108 now. Sit upright, open windows, loosen tight clothing.",
            "hindi": "🚨 आपातकाल: अभी 108 पर कॉल करें। सीधे बैठें, खिड़की खोलें, कपड़े ढीले करें।",
            "marathi": "🚨 आपत्कालीन: आत्ता 108 वर कॉल करा. सरळ बसा, खिडकी उघडा, कपडे सैल करा।",
            "urgency": "critical",
            "action": "call_108"
        },
        "unconscious": {
            "english": "🚨 EMERGENCY: Call 108. Check breathing. Place in recovery position if breathing.",
            "hindi": "🚨 आपातकाल: 108 पर कॉल करें। सांस चेक करें। यदि सांस है तो रिकवरी पोजीशन में रखें।",
            "marathi": "🚨 आपत्कालीन: 108 वर कॉल करा. श्वास तपासा. श्वास असल्यास रिकव्हरी पोझिशनमध्ये ठेवा।",
            "urgency": "critical",
            "action": "call_108"
        },
        "accident": {
            "english": "🚨 EMERGENCY: Call 108. Apply pressure on wound with clean cloth.",
            "hindi": "🚨 आपातकाल: 108 पर कॉल करें। साफ कपड़े से घाव पर दबाव दें।",
            "marathi": "🚨 आपत्कालीन: 108 वर कॉल करा. स्वच्छ कापडाने जखमेवर दाब द्या।",
            "urgency": "critical",
            "action": "call_108"
        }
    },
    "doctor_needed": {
        "fever": {
            "english": "High fever detected. Take paracetamol, drink fluids, sponge with water. Book consultation if fever >102°F or >3 days.",
            "hindi": "तेज बुखार है। पैरासिटामोल लें, खूब पानी पिएं, पानी से पोंछें। यदि बुखार 102°F से ज्यादा या 3 दिन से ज्यादा हो तो डॉक्टर से परामर्श करें।",
            "marathi": "उच्च ताप आहे. पॅरासिटामॉल घ्या, भरपूर पाणी प्या, पाण्याने पुसा. जर ताप 102°F पेक्षा जास्त किंवा 3 दिवसांपेक्षा जास्त असेल तर डॉक्टरांचा सल्ला घ्या।",
            "urgency": "moderate",
            "action": "book_consult"
        },
        "diarrhea": {
            "english": "Give ORS every 30 minutes. Avoid solid food. Consult doctor if blood in stool or severe dehydration.",
            "hindi": "हर 30 मिनट में ORS दें। ठोस खाना न दें। यदि मल में खून या गंभीर निर्जलीकरण हो तो डॉक्टर से परामर्श करें।",
            "marathi": "दर 30 मिनिटांनी ORS द्या. घन पदार्थ टाळा. जर विष्ठेत रक्त किंवा गंभीर निर्जलीकरण असेल तर डॉक्टरांचा सल्ला घ्या।",
            "urgency": "moderate",
            "action": "book_consult"
        },
        "stomach_pain": {
            "english": "Rest, avoid heavy meals. Drink warm water. Book consultation if severe or persistent pain.",
            "hindi": "आराम करें, भारी खाना न खाएं। गर्म पानी पिएं। यदि दर्द तेज या लगातार हो तो डॉक्टर से परामर्श करें।",
            "marathi": "विश्रांती घ्या, जड पदार्थ टाळा. कोमट पाणी प्या. जर वेदना तीव्र किंवा सतत असेल तर डॉक्टरांचा सल्ला घ्या।",
            "urgency": "moderate",
            "action": "monitor"
        }
    },
    "self_care": {
        "cough": {
            "english": "Rest well, drink warm fluids (tulsi kadha, ginger tea), steam 2-3 times daily. Use honey for cough.",
            "hindi": "अच्छे से आराम करें, गर्म तरल पिएं (तुलसी काढ़ा, अदरक की चाय), दिन में 2-3 बार भाप लें। खांसी के लिए शहद लें।",
            "marathi": "चांगली विश्रांती घ्या, उबदार पदार्थ प्या (तुळशीचा काढा, आल्याचा चहा), दिवसातून 2-3 वेळा वाफ घ्या. खोकल्यासाठी मध घ्या।",
            "urgency": "low",
            "action": "self_care"
        },
        "headache": {
            "english": "Rest in dark quiet room. Cold compress on forehead. Take paracetamol if needed.",
            "hindi": "अंधेरे शांत कमरे में आराम करें। माथे पर ठंडा सेक लगाएं। जरूरत हो तो पैरासिटामोल लें।",
            "marathi": "अंधाऱ्या शांत खोलीत विश्रांती घ्या. कपाळावर थंड पट्टी लावा. गरज असल्यास पॅरासिटामॉल घ्या।",
            "urgency": "low",
            "action": "self_care"
        },
        "body_pain": {
            "english": "Rest, nutritious food, proper hydration. Light exercise if possible.",
            "hindi": "पर्याप्त आराम, पौष्टिक भोजन, पानी पिएं। संभव हो तो हल्का व्यायाम।",
            "marathi": "पुरेशी विश्रांती, पौष्टिक अन्न, भरपूर पाणी. शक्य असल्यास हलका व्यायाम।",
            "urgency": "low",
            "action": "self_care"
        }
    }
}

# Keyword mappings for symptom detection
symptom_keywords = {
    "chest_pain": ["chest", "heart", "cardiac", "सीने", "छाती", "छातीत", "हृदय"],
    "breathing": ["breath", "breathing", "breathless", "सांस", "दम", "श्वास"],
    "unconscious": ["unconscious", "faint", "बेहोश", "चेतना", "बेशुद्ध"],
    "accident": ["accident", "bleeding", "injury", "खून", "चोट", "अपघात"],
    "fever": ["fever", "temperature", "बुखार", "ज्वर", "ताप"],
    "diarrhea": ["diarrhea", "loose", "motion", "दस्त", "पतले", "जुलाब"],
    "stomach_pain": ["stomach", "abdomen", "belly", "पेट", "उदर", "पोट"],
    "cough": ["cough", "cold", "खांसी", "जुकाम", "सर्दी", "खोकला"],
    "headache": ["head", "headache", "migraine", "सिर", "सिरदर्द", "डोकेदुखी", "डोके"],
    "body_pain": ["body", "weakness", "pain", "ache", "कमजोरी", "दर्द", "अशक्त"]
}

# Mock data
mock_hospitals = [
    {"name": "Primary Health Centre, Sector 12", "distance": "2.3 km", "type": "PHC", "phone": "1234567890", "free": True},
    {"name": "Community Health Centre, Main Road", "distance": "5.7 km", "type": "CHC", "phone": "1234567891", "free": True},
    {"name": "District Hospital", "distance": "12 km", "type": "District", "phone": "1234567892", "free": True}
]

available_doctors = [
    {"id": 1, "name": "Dr. Rajesh Kumar", "specialization": "General Medicine", "languages": ["Hindi", "English", "Marathi"], "slots": ["10:00 AM", "2:00 PM"]},
    {"id": 2, "name": "Dr. Priya Sharma", "specialization": "Pediatrics", "languages": ["Hindi", "English"], "slots": ["11:00 AM", "3:00 PM"]},
    {"id": 3, "name": "Dr. Amit Patel", "specialization": "General Physician", "languages": ["Hindi", "Marathi", "English"], "slots": ["9:00 AM", "1:00 PM"]}
]

health_schemes = [
    {
        "name": "Ayushman Bharat",
        "coverage": "₹5 lakh per family per year",
        "benefits": "Free treatment at empanelled hospitals",
        "eligibility": "Based on SECC database",
        "helpline": "14555"
    }
]

# Ollama Integration (optional - fallback to keyword matching)
class OllamaClassifier:
    def __init__(self):
        self.ollama_url = "http://localhost:11434/api/generate"
        self.model = "llama3.2:3b"
        self.ollama_available = False
    
    async def classify_symptom(self, user_message: str, language: str) -> str:
        # Try Ollama first, fallback to keyword matching
        try:
            classification_prompt = f"""Extract the main health symptom from: "{user_message}"

Respond with ONLY ONE keyword: chest_pain, breathing, unconscious, accident, fever, diarrhea, stomach_pain, cough, headache, body_pain, unknown

Keyword:"""

            async with httpx.AsyncClient() as client:
                response = await client.post(
                    self.ollama_url,
                    json={
                        "model": self.model,
                        "prompt": classification_prompt,
                        "stream": False,
                        "options": {"temperature": 0.3, "max_tokens": 10}
                    },
                    timeout=10.0
                )
                
                if response.status_code == 200:
                    result = response.json()
                    self.ollama_available = True
                    return result["response"].strip().lower()
                    
        except Exception as e:
            print(f"Ollama not available, using keyword matching: {e}")
        
        # Fallback to keyword matching
        return self.fallback_classify(user_message)
    
    def fallback_classify(self, message: str) -> str:
        msg_lower = message.lower()
        
        for symptom, keywords in symptom_keywords.items():
            if any(keyword in msg_lower for keyword in keywords):
                return symptom
        
        return "unknown"

ollama_classifier = OllamaClassifier()
consultations = {}
conversations = {}
medicine_reminders = {}

def get_medical_response(symptom: str, language: str) -> Dict:
    # Search through categories for the symptom
    for category, conditions in medical_knowledge_base.items():
        if symptom in conditions:
            protocol = conditions[symptom]
            return {
                "response": protocol.get(language, protocol["english"]),
                "urgency": protocol["urgency"],
                "action": protocol["action"],
                "category": category
            }
    
    # Default response if symptom not found
    default_responses = {
        "english": "Cannot identify specific condition. Please describe your symptoms in detail or call 108 for emergency.",
        "hindi": "विशिष्ट स्थिति की पहचान नहीं हो सकी। कृपया अपने लक्षण विस्तार से बताएं या आपातकाल के लिए 108 पर कॉल करें।",
        "marathi": "विशिष्ट स्थिती ओळखू शकत नाही. कृपया तुमची लक्षणे तपशीलवार सांगा किंवा आपत्कालीनसाठी 108 वर कॉल करा।"
    }
    
    return {
        "response": default_responses.get(language, default_responses["english"]),
        "urgency": "moderate",
        "action": "consult_doctor",
        "category": "unknown"
    }

@app.get("/")
async def root():
    return {
        "service": "Rural Healthcare AI Bot - Enhanced",
        "version": "2.0.1",
        "features": [
            "Multi-language support (English, Hindi, Marathi)",
            "Voice support (browser-based speech recognition)",
            "Medicine reminder system",
            "Symptom-based first aid guidance",
            "Hospital/clinic locator",
            "Free tele-consultation booking",
            "Government health schemes info"
        ],
        "emergency": "Always call 108 for emergencies",
        "note": "Voice processing happens in browser - backend processes text only",
        "ollama_status": "optional - falls back to keyword matching"
    }

@app.post("/health-query")
async def handle_health_query(query: HealthQuery):
    try:
        user_id = query.user_id
        
        if user_id not in conversations:
            conversations[user_id] = []
        
        # Classify symptom (tries Ollama, falls back to keywords)
        symptom = await ollama_classifier.classify_symptom(query.message, query.language)
        medical_response = get_medical_response(symptom, query.language)
        nearby_hospitals = mock_hospitals[:3] if query.location else []
        
        # Add disclaimer
        disclaimer = {
            "english": "\n\n⚠️ First-aid guidance only. Always consult qualified doctor for proper treatment.",
            "hindi": "\n\n⚠️ केवल प्राथमिक चिकित्सा मार्गदर्शन। उचित उपचार के लिए हमेशा योग्य डॉक्टर से परामर्श करें।",
            "marathi": "\n\n⚠️ केवळ प्राथमिक वैद्यकीय मार्गदर्शन. योग्य उपचारासाठी नेहमी पात्र डॉक्टरांचा सल्ला घ्या।"
        }
        
        final_response = medical_response["response"] + disclaimer.get(query.language, disclaimer["english"])
        
        # Store conversation
        conversations[user_id].append({
            "query": query.message,
            "symptom": symptom,
            "response": final_response,
            "urgency": medical_response["urgency"],
            "timestamp": datetime.now().isoformat()
        })
        
        return {
            "response": final_response,
            "urgency": medical_response["urgency"],
            "action": medical_response["action"],
            "symptom_detected": symptom,
            "nearby_hospitals": nearby_hospitals,
            "emergency_number": "108",
            "timestamp": datetime.now().isoformat()
        }
        
    except Exception as e:
        print(f"Error processing health query: {e}")
        return {
            "response": "Technical error occurred. For emergency, please call 108 immediately.",
            "urgency": "moderate",
            "action": "call_108",
            "error": str(e)
        }

@app.post("/set-medicine-reminder")
async def set_medicine_reminder(reminder: MedicineReminder):
    try:
        reminder_id = str(uuid.uuid4())
        
        reminder_data = {
            "id": reminder_id,
            "user_id": reminder.user_id,
            "medicine_name": reminder.medicine_name,
            "dosage": reminder.dosage,
            "times": reminder.times,
            "duration_days": reminder.duration_days,
            "language": reminder.language,
            "created_at": datetime.now().isoformat(),
            "expires_at": (datetime.now() + timedelta(days=reminder.duration_days)).isoformat()
        }
        
        if reminder.user_id not in medicine_reminders:
            medicine_reminders[reminder.user_id] = []
        
        medicine_reminders[reminder.user_id].append(reminder_data)
        
        messages = {
            "english": f"Reminder set for {reminder.medicine_name} - {len(reminder.times)} times daily for {reminder.duration_days} days",
            "hindi": f"{reminder.medicine_name} के लिए रिमाइंडर सेट - दिन में {len(reminder.times)} बार, {reminder.duration_days} दिनों के लिए",
            "marathi": f"{reminder.medicine_name} साठी रिमाइंडर सेट - दिवसातून {len(reminder.times)} वेळा, {reminder.duration_days} दिवसांसाठी"
        }
        
        return {
            "success": True,
            "reminder_id": reminder_id,
            "message": messages.get(reminder.language, messages["english"]),
            "next_reminder": reminder.times[0] if reminder.times else None
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to set reminder: {str(e)}")

@app.get("/get-medicine-reminders/{user_id}")
async def get_medicine_reminders(user_id: str):
    user_reminders = medicine_reminders.get(user_id, [])
    active_reminders = [
        r for r in user_reminders 
        if datetime.fromisoformat(r['expires_at']) > datetime.now()
    ]
    
    return {
        "reminders": active_reminders,
        "total_active": len(active_reminders)
    }

@app.get("/hospitals-nearby")
async def find_nearby_hospitals():
    return {
        "hospitals": mock_hospitals,
        "note": "Free treatment available under Ayushman Bharat scheme"
    }

@app.post("/book-teleconsult")
async def book_tele_consultation(booking: TeleConsultBooking):
    try:
        booking_id = str(uuid.uuid4())
        
        # Filter doctors by language preference
        suitable_doctors = [
            d for d in available_doctors 
            if booking.language.capitalize() in d["languages"]
        ]
        
        if not suitable_doctors:
            suitable_doctors = available_doctors
        
        available_doctor = random.choice(suitable_doctors)
        available_slot = random.choice(available_doctor["slots"])
        
        consultation_data = {
            "booking_id": booking_id,
            "doctor": available_doctor,
            "scheduled_time": available_slot,
            "symptoms": booking.symptoms,
            "language": booking.language,
            "status": "confirmed",
            "created_at": datetime.now().isoformat()
        }
        
        consultations[booking_id] = consultation_data
        
        messages = {
            "english": f"Consultation booked with {available_doctor['name']} at {available_slot}",
            "hindi": f"{available_doctor['name']} के साथ {available_slot} पर परामर्श बुक किया गया",
            "marathi": f"{available_doctor['name']} सोबत {available_slot} वाजता सल्ला बुक केला"
        }
        
        return {
            "success": True,
            "booking": consultation_data,
            "message": messages.get(booking.language, messages["english"])
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Booking failed: {str(e)}")

@app.get("/health-schemes")
async def get_health_schemes():
    return {
        "schemes": health_schemes,
        "total_schemes": len(health_schemes)
    }

@app.get("/doctors-available")
async def get_available_doctors(language: str = "hindi"):
    filtered = [d for d in available_doctors if language.capitalize() in d["languages"]]
    return {
        "doctors": filtered if filtered else available_doctors,
        "total": len(filtered) if filtered else len(available_doctors)
    }

if __name__ == "__main__":
    import uvicorn
    print("=" * 60)
    print("🏥 Rural Healthcare AI Bot - Enhanced Version 2.0.1")
    print("=" * 60)
    print("✨ Features:")
    print("  - Multi-language: English, Hindi, Marathi")
    print("  - Voice support: Browser-based (no backend needed)")
    print("  - Medicine reminders")
    print("  - Symptom classification (Ollama optional)")
    print("  - Tele-consultation booking")
    print("=" * 60)
    print("🚀 Starting server on http://localhost:8000")
    print("📱 Voice features work in browser (Chrome/Edge recommended)")
    print("⚠️  PROTOTYPE: Medical advice requires professional verification")
    print("=" * 60)
    uvicorn.run(app, host="0.0.0.0", port=8000)
