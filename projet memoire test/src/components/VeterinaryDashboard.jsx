import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { 
  getAllAnimals, 
  createAnimal, 
  getAnimalByRfid, 
  updateAnimalHealth, 
  clearAuth, 
  getName 
} from '../services/api';
import LanguageSwitcher from './LanguageSwitcher';
import NotificationDropdown from './NotificationDropdown';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix missing marker icons in leaflet due to webpack/vite issues
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const localT = {
  en: {
    title: "Veterinary Officer Control Center",
    subtitle: "AgriGov Department of Livestock Health and Quarantine",
    totalAnimals: "Total Registered Animals",
    activeQuarantine: "Active Quarantine Cases",
    pendingVaccines: "Pending Vaccinations",
    registerAnimal: "Livestock Registration Form",
    scannerTitle: "RFID Tag Scanning Simulator",
    scannerSub: "Select or type a tag ID to fetch the live digital health card",
    tagId: "Tag ID (RFID)",
    internalId: "Internal ID",
    breed: "Breed (e.g. Ouled Djelal / Brown Angus)",
    species: "Species",
    owner: "Owner (Email / ID / Username)",
    birthdate: "Birthdate / Age",
    healthStatus: "Initial Health Status",
    submitRegistration: "Register Livestock Profile",
    healthCardTitle: "Digital Health Card (البطاقة الصحية الرقمية)",
    setHealthy: "Set Healthy",
    setSick: "Set Sick",
    setQuarantine: "Set Quarantine",
    clearSuspicious: "Clear Suspicious Alert",
    flagSuspicious: "Flag Suspicious Alert",
    vaccinationLogTitle: "Structured Vaccination Log (سجل التلقيحات الحالية)",
    fmdName: "FMD (لقاح الحمى القلاعية)",
    brucellosisName: "Brucellosis (لقاح داء البروسيلات)",
    certified: "Certified by Ministry",
    notCertified: "Unvaccinated / Pending Review",
    certifyBtn: "Certify Dose",
    decertifyBtn: "Revoke Certification",
    registeredSuccess: "Livestock profile registered successfully!",
    scanSuccess: "RFID scan successful. Profile loaded.",
    healthUpdateSuccess: "Animal health profile updated successfully.",
    searchPlaceholder: "Search or enter RFID Tag...",
    statusLabel: "Health Status",
    movementAlert: "Suspicious Movement Alert",
    location: "Location",
    farmer: "Farmer",
    registeredAt: "Registration Date",
    logout: "Logout",
    scanning: "Scanning RFID tag...",
    selectSpecies: "Select Species",
    cow: "Cow",
    sheep: "Sheep",
    goat: "Goat",
    healthy: "Healthy",
    sick: "Sick",
    quarantine: "Quarantine",
    selectPlaceholder: "Choose an option",
    stampText: "APPROVED & SIGNED BY DZA MINISTRY VET",
    stampSignature: "Signature: Dr. Slatmi",
    vaccineDate: "Dose Date",
    vaccineStatus: "Status",
    vaccineName: "Vaccine",
    mapTitle: "Live Spatial GPS Tracking Map (الخريطة الجغرافية للتتبع)",
    mapSub: "Real-time location of the animal scanned in the field",
    reportTitle: "Official Veterinary Health Report",
    reportSub: "Official Diagnostic & Health Status Certificate",
    reportHeader: "Rapport Médical Vétérinaire / تقرير طبي بيطري",
    observationsLabel: "Veterinary Doctor's Observations & Recommendations",
    observationsPlaceholder: "Enter observations, quarantine notes, or treatment plan...",
    printReportBtn: "Print Official Report",
    safetyWarning: "SAFETY WARNING: Suspicious movement detected or animal placed in quarantine. Strictest isolation rules apply. No transportation allowed without Ministry authorization.",
    complianceNote: "COMPLIANCE CONFIRMED: Animal meets all general veterinary health requirements and is cleared for local transport and registry.",
    govHeaderAr: "الجمهورية الجزائرية الديمقراطية الشعبية\nوزارة الفلاحة والتنمية الريفية",
    govHeaderFr: "République Algérienne Démocratique et Populaire\nMinistère de l'Agriculture et du Développement Rural",
    certifyTitle: "OFFICIAL HEALTH CERTIFICATE",
    signatureTitle: "Veterinary Officer Signature & Stamp"
  },
  ar: {
    title: "مركز تحكم الطبيب البيطري",
    subtitle: "وزارة الفلاحة - مديرية الصحة الحيوانية والحجر الصحي",
    totalAnimals: "إجمالي الحيوانات المسجلة",
    activeQuarantine: "حالات الحجر الصحي النشطة",
    pendingVaccines: "التلقيحات المعلقة",
    registerAnimal: "إضافة معلومات الكبش / المواشي",
    scannerTitle: "محاكي قارئ RFID للبطاقة الصحية",
    scannerSub: "اختر أو اكتب رقم البطاقة للحصول على الملف الصحي الرقمي المباشر",
    tagId: "رقم البطاقة (RFID)",
    internalId: "المعرف الداخلي",
    breed: "السلالة (مثال: أولاد جلال / أنغوس)",
    species: "النوع",
    owner: "المالك (البريد الإلكتروني / المعرف)",
    birthdate: "تاريخ الميلاد / السن",
    healthStatus: "الحالة الصحية الأولية",
    submitRegistration: "تسجيل ملف المواشي",
    healthCardTitle: "البطاقة الصحية الرقمية",
    setHealthy: "تحديد كسليم",
    setSick: "تحديد كمريض",
    setQuarantine: "وضع في الحجر الصحي",
    clearSuspicious: "إزالة تنبيه الحركة المشبوهة",
    flagSuspicious: "تفعيل تنبيه الحركة المشبوهة",
    vaccinationLogTitle: "سجل التلقيحات الحالية",
    fmdName: "لقاح الحمى القلاعية (FMD)",
    brucellosisName: "لقاح داء البروسيلات (Brucellosis)",
    certified: "مصادق عليه من الوزارة",
    notCertified: "غير ملقح / قيد المراجعة",
    certifyBtn: "مصادقة الجرعة",
    decertifyBtn: "إلغاء المصادقة",
    registeredSuccess: "تم تسجيل المواشي بنجاح!",
    scanSuccess: "نجحت عملية قراءة RFID. تم تحميل الملف.",
    healthUpdateSuccess: "تم تحديث الملف الصحي الحيواني بنجاح.",
    searchPlaceholder: "البحث عن طريق رقم البطاقة RFID...",
    statusLabel: "الحالة الصحية",
    movementAlert: "تنبيه حركة مشبوهة",
    location: "الموقع الجغرافي",
    farmer: "المربي",
    registeredAt: "تاريخ التسجيل",
    logout: "تسجيل الخروج",
    scanning: "جاري مسح بطاقة RFID...",
    selectSpecies: "اختر النوع",
    cow: "بقرة",
    sheep: "خروف",
    goat: "ماعز",
    healthy: "سليم",
    sick: "مريض",
    quarantine: "حجر صحي",
    selectPlaceholder: "اختر خياراً",
    stampText: "معتمد وموقع من الطبيب البيطري للوزارة",
    stampSignature: "التوقيع: د. السلاطمي",
    vaccineDate: "تاريخ الجرعة",
    vaccineStatus: "الحالة",
    vaccineName: "اللقاح",
    mapTitle: "خريطة التتبع المباشر GPS للمواشي",
    mapSub: "الموقع الجغرافي الحي والمباشر للمواشي في الحقل",
    reportTitle: "التقرير الطبي البيطري الرسمي",
    reportSub: "شهادة التشخيص والحالة الصحية الرسمية للمواشي",
    reportHeader: "Rapport Médical Vétérinaire / تقرير طبي بيطري",
    observationsLabel: "ملاحظات وتوصيات الطبيب البيطري",
    observationsPlaceholder: "أدخل الملاحظات، شروط الحجر الصحي، أو خطة العلاج...",
    printReportBtn: "طباعة التقرير الرسمي",
    safetyWarning: "تحذير أمني وصحي: تم اكتشاف تحركات مشبوهة أو تم وضع الحيوان في الحجر الصحي. يمنع منعا باتا نقله خارج المنطقة دون ترخيص رسمي من الوزارة.",
    complianceNote: "الحالة مستقرة: لا توجد تحركات مشبوهة مسجلة. الحيوان يستوفي الشروط العامة للصحة ومرخص للتنقل المحلي والتسجيل.",
    govHeaderAr: "الجمهورية الجزائرية الديمقراطية الشعبية\nوزارة الفلاحة والتنمية الريفية",
    govHeaderFr: "République Algérienne Démocratique et Populaire\nMinistère de l'Agriculture et du Développement Rural",
    certifyTitle: "شهادة صحية رسمية للمواشي",
    signatureTitle: "توقيع وختم الطبيب البيطري للوزارة"
  },
  fr: {
    title: "Centre de Contrôle Vétérinaire",
    subtitle: "Ministère de l'Agriculture - Santé Animale & Quarantaine",
    totalAnimals: "Total Animaux Enregistrés",
    activeQuarantine: "Cas Actifs de Quarantaine",
    pendingVaccines: "Vaccinations en Attente",
    registerAnimal: "Enregistrer un Nouvel Animal",
    scannerTitle: "Simulateur de Scanner RFID",
    scannerSub: "Sélectionnez ou saisissez un tag RFID pour charger la carte de santé",
    tagId: "Tag ID (RFID)",
    internalId: "ID Interne",
    breed: "Race",
    species: "Espèce",
    owner: "Propriétaire (Email / ID)",
    birthdate: "Date de Naissance",
    healthStatus: "Statut de Santé Initial",
    submitRegistration: "Enregistrer le Profil",
    healthCardTitle: "Carte de Santé Numérique",
    setHealthy: "Définir comme Sain",
    setSick: "Définir comme Malade",
    setQuarantine: "Mettre en Quarantaine",
    clearSuspicious: "Effacer l'Alerte de Mouvement",
    flagSuspicious: "Signaler un Mouvement Suspect",
    vaccinationLogTitle: "Registre des Vaccinations",
    fmdName: "Fièvre Aphteuse (FMD)",
    brucellosisName: "Brucellose",
    certified: "Certifié par le Ministère",
    notCertified: "Non Vacciné / En Attente",
    certifyBtn: "Certifier la Dose",
    decertifyBtn: "Annuler la Certification",
    registeredSuccess: "Profil enregistré avec succès !",
    scanSuccess: "Scan RFID réussi. Profil chargé.",
    healthUpdateSuccess: "Profil de santé mis à jour.",
    searchPlaceholder: "Rechercher par Tag RFID...",
    statusLabel: "Statut de Santé",
    movementAlert: "Alerte de Mouvement Suspect",
    location: "Localisation",
    farmer: "Éleveur",
    registeredAt: "Date d'Enregistrement",
    logout: "Se déconnecter",
    scanning: "Scan RFID en cours...",
    selectSpecies: "Sélectionner l'Espèce",
    cow: "Vache",
    sheep: "Mouton",
    goat: "Chèvre",
    healthy: "Sain",
    sick: "Malade",
    quarantine: "Quarantaine",
    selectPlaceholder: "Choisir une option",
    stampText: "APPROUVÉ & SIGNÉ PAR LE VÉTÉRINAIRE",
    stampSignature: "Signature: Dr. Slatmi",
    vaccineDate: "Date de Dose",
    vaccineStatus: "Statut",
    vaccineName: "Vaccin",
    mapTitle: "Carte de Suivi GPS en Direct",
    mapSub: "Localisation en temps réel de l'animal sur le terrain",
    reportTitle: "Rapport Médical Vétérinaire Officiel",
    reportSub: "Diagnostic Officiel & Certificat de Statut Sanitaire",
    reportHeader: "Rapport Médical Vétérinaire / تقرير طبي بيطري",
    observationsLabel: "Observations & Recommandations du Vétérinaire",
    observationsPlaceholder: "Saisir les observations, conditions de quarantaine ou plan de traitement...",
    printReportBtn: "Imprimer le Rapport",
    safetyWarning: "ALERTE DE SÉCURITÉ ET DE SANTÉ: Mouvements suspects détectés ou animal placé en quarantaine. Interdiction stricte de déplacement sans autorisation officielle du Ministère.",
    complianceNote: "CONFORMITÉ CONFIRMÉE: L'animal remplit les conditions sanitaires requises et est autorisé pour le transport local et l'enregistrement.",
    govHeaderAr: "الجمهورية الجزائرية الديمقراطية الشعبية\nوزارة الفلاحة والتنمية الريفية",
    govHeaderFr: "République Algérienne Démocratique et Populaire\nMinistère de l'Agriculture et du Développement Rural",
    certifyTitle: "CERTIFICAT SANITAIRE OFFICIEL",
    signatureTitle: "Signature & Cachet du Vétérinaire Officiel"
  }
};

export default function VeterinaryDashboard() {
  const { i18n } = useTranslation();
  const navigate = useNavigate();
  
  const currentLang = i18n.language || 'en';
  const tLocal = localT[currentLang] || localT.en;

  const vetName = getName() || 'Dr. Slatmi';
  const vetInitials = vetName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

  // Stats States
  const [animals, setAnimals] = useState([]);
  const [loadingStats, setLoadingStats] = useState(true);
  const [alertMsg, setAlertMsg] = useState({ type: '', text: '' });

  // Registration Form States
  const [regRfid, setRegRfid] = useState('');
  const [regInternalId, setRegInternalId] = useState('');
  const [regSpecies, setRegSpecies] = useState('Sheep');
  const [regBreed, setRegBreed] = useState('');
  const [regOwner, setRegOwner] = useState('');
  const [regBirthdate, setRegBirthdate] = useState('');
  const [regHealthStatus, setRegHealthStatus] = useState('Healthy');
  const [submittingReg, setSubmittingReg] = useState(false);

  // Search & Scanning States
  const [searchRfid, setSearchRfid] = useState('');
  const [scannedAnimal, setScannedAnimal] = useState(null);
  const [observations, setObservations] = useState('');
  const [loadingScan, setLoadingScan] = useState(false);

  // Custom Local Vaccine Stamping
  const [vaccineStamps, setVaccineStamps] = useState({});

  // Leaflet Map Refs
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);

  const mockTags = [
    { tag: 'DZ-001-2026', desc: 'Cow - Brown Angus (El Oued)' },
    { tag: 'DZ-002-2026', desc: 'Sheep - Ouled Djelal (Batna)' },
    { tag: 'DZ-003-2026', desc: 'Goat - Arabia (Biskra)' },
    { tag: 'DZ-004-2026', desc: 'Cow - Holstein (Mascara)' },
  ];

  const fetchAnimals = async () => {
    try {
      setLoadingStats(true);
      const data = await getAllAnimals();
      setAnimals(data || []);
    } catch (err) {
      console.error("Error fetching animals stats", err);
    } finally {
      setLoadingStats(false);
    }
  };

  useEffect(() => {
    fetchAnimals();

    // Load custom vaccine stamps from local storage
    const storedStamps = localStorage.getItem('agrigov_vaccine_stamps');
    if (storedStamps) {
      setVaccineStamps(JSON.parse(storedStamps));
    } else {
      // Default mock stamps
      const defaultStamps = {
        'DZ-001-2026': { fmd: true, brucellosis: true, fmdDate: '2026-02-10', brucellosisDate: '2026-03-01' },
        'DZ-002-2026': { fmd: true, brucellosis: false, fmdDate: '2026-01-15', brucellosisDate: '' },
        'DZ-003-2026': { fmd: false, brucellosis: true, fmdDate: '', brucellosisDate: '2026-02-22' },
        'DZ-004-2026': { fmd: false, brucellosis: false, fmdDate: '', brucellosisDate: '' },
      };
      setVaccineStamps(defaultStamps);
      localStorage.setItem('agrigov_vaccine_stamps', JSON.stringify(defaultStamps));
    }
  }, []);

  // Update Leaflet Map when scannedAnimal changes
  useEffect(() => {
    if (!scannedAnimal || !scannedAnimal.latitude || !scannedAnimal.longitude || !mapRef.current) {
      // Clean up map instance if scannedAnimal is cleared
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markerRef.current = null;
      }
      return;
    }

    const coords = [parseFloat(scannedAnimal.latitude), parseFloat(scannedAnimal.longitude)];

    try {
      if (!mapInstanceRef.current) {
        mapInstanceRef.current = L.map(mapRef.current).setView(coords, 10);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors'
        }).addTo(mapInstanceRef.current);
      } else {
        mapInstanceRef.current.setView(coords, 10);
      }

      if (markerRef.current) {
        mapInstanceRef.current.removeLayer(markerRef.current);
      }

      let bgColor = 'bg-blue-600';
      let iconName = 'pets';

      if (scannedAnimal.species?.toLowerCase() === 'sheep') {
        bgColor = 'bg-green-600';
      } else if (scannedAnimal.species?.toLowerCase() === 'goat') {
        bgColor = 'bg-amber-600';
      }

      if (scannedAnimal.suspicious_movement) {
        bgColor = 'bg-red-600 animate-pulse border-4 border-red-300';
        iconName = 'warning';
      }

      const customIcon = L.divIcon({
        className: 'custom-leaflet-marker-override',
        html: `<div class="flex items-center justify-center w-8 h-8 rounded-full ${bgColor} shadow-lg border-2 border-white text-white">
                 <span class="material-symbols-outlined text-[14px]">${iconName}</span>
               </div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });

      markerRef.current = L.marker(coords, { icon: customIcon })
        .addTo(mapInstanceRef.current)
        .bindPopup(`
          <div class="p-1 text-slate-800 font-sans text-xs">
            <p class="font-black text-sm text-primary mb-0.5">${scannedAnimal.rfid_tag}</p>
            <p class="font-bold">Breed: ${scannedAnimal.breed}</p>
            <p>Status: ${scannedAnimal.health_status}</p>
          </div>
        `)
        .openPopup();
    } catch (err) {
      console.error("Leaflet rendering error", err);
    }
  }, [scannedAnimal]);

  // Synchronize observations based on scanned animal status
  useEffect(() => {
    if (scannedAnimal) {
      const isQuarantineOrSuspicious = 
        scannedAnimal.health_status?.toLowerCase() === 'quarantine' || 
        scannedAnimal.health_status?.toLowerCase() === 'sick' ||
        scannedAnimal.suspicious_movement;

      if (isQuarantineOrSuspicious) {
        setObservations(
          `CRITICAL VETERINARY OBSERVATION:\n- Animal health profile marked as ${scannedAnimal.health_status.toUpperCase()} or has suspicious movement alerts.\n- Enforcing strict quarantine protocol, isolation rules, and bio-security measures immediately.\n- Movement of livestock from target location (${scannedAnimal.location_name || 'N/A'}) is strictly prohibited.`
        );
      } else {
        setObservations(
          `GENERAL HEALTH OBSERVATION:\n- Animal is in good health and clinical parameters are stable.\n- No signs of contagious livestock diseases (FMD, Brucellosis, etc.) detected during physical screening.\n- Cleared for standard distribution and regional movement.`
        );
      }
    } else {
      setObservations('');
    }
  }, [scannedAnimal?.id, scannedAnimal?.health_status, scannedAnimal?.suspicious_movement]);

  const handleLogout = () => {
    clearAuth();
    navigate('/login');
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setSubmittingReg(true);
    setAlertMsg({ type: '', text: '' });

    const payload = {
      rfid_tag: regRfid,
      internal_id: regInternalId,
      species: regSpecies,
      breed: regBreed,
      birth_date: regBirthdate,
      health_status: regHealthStatus,
      farmer: regOwner,
      latitude: 36.75, // Default Algiers coords
      longitude: 3.06,
      region: 'Algiers',
      location_name: 'National Veterinary Quarantine, Algiers'
    };

    try {
      const newAnim = await createAnimal(payload);
      setAlertMsg({ type: 'success', text: tLocal.registeredSuccess });
      
      // Update list
      fetchAnimals();

      // Set default vaccine log for this new tag
      const updatedStamps = { ...vaccineStamps };
      updatedStamps[newAnim.rfid_tag] = {
        fmd: false,
        brucellosis: false,
        fmdDate: '',
        brucellosisDate: ''
      };
      setVaccineStamps(updatedStamps);
      localStorage.setItem('agrigov_vaccine_stamps', JSON.stringify(updatedStamps));

      // Reset form
      setRegRfid('');
      setRegInternalId('');
      setRegBreed('');
      setRegOwner('');
      setRegBirthdate('');
    } catch (err) {
      console.error(err);
      setAlertMsg({ type: 'error', text: err?.data?.error || err?.data?.rfid_tag?.[0] || 'Registration failed.' });
    } finally {
      setSubmittingReg(false);
    }
  };

  const handleScan = async (tag) => {
    const finalTag = tag || searchRfid;
    if (!finalTag) return;

    setLoadingScan(true);
    setAlertMsg({ type: '', text: '' });

    try {
      const data = await getAnimalByRfid(finalTag);
      setScannedAnimal(data);
      setSearchRfid(finalTag);
    } catch (err) {
      // Auto-seed for the live demo if not found in db
      if (err.status === 404) {
        try {
          let species = 'Sheep';
          let breed = 'Ouled Djelal';
          let birthDate = '2025-05-18';
          let lat = 35.55; // Batna
          let lng = 6.17;
          let region = 'Batna';
          let loc = 'Menaa, Batna, Algeria';

          if (finalTag === 'DZ-001-2026') {
            species = 'Cow';
            breed = 'Brown Angus';
            birthDate = '2024-03-12';
            lat = 33.35; // El Oued
            lng = 6.85;
            region = 'El Oued';
            loc = 'Guemar, El Oued, Algeria';
          } else if (finalTag === 'DZ-003-2026') {
            species = 'Goat';
            breed = 'Arabia';
            birthDate = '2025-01-22';
            lat = 34.85; // Biskra
            lng = 5.73;
            region = 'Biskra';
            loc = 'Tolga, Biskra, Algeria';
          } else if (finalTag === 'DZ-004-2026') {
            species = 'Cow';
            breed = 'Holstein';
            birthDate = '2023-11-05';
            lat = 35.40; // Mascara
            lng = 0.14;
            region = 'Mascara';
            loc = 'Sig, Mascara, Algeria';
          }

          const payload = {
            rfid_tag: finalTag,
            internal_id: `MOCK-${finalTag}`,
            species: species,
            breed: breed,
            birth_date: birthDate,
            health_status: 'Healthy',
            farmer: 'farmer@gmail.com', 
            latitude: lat,
            longitude: lng,
            region: region,
            location_name: loc
          };

          await createAnimal(payload);
          const data = await getAnimalByRfid(finalTag);
          setScannedAnimal(data);
          setSearchRfid(finalTag);
          fetchAnimals();
        } catch (createErr) {
          console.error("Auto-seeding failed:", createErr);
          setScannedAnimal(null);
          setAlertMsg({ type: 'error', text: 'Animal not found in database, and auto-seeding failed.' });
        }
      } else {
        setScannedAnimal(null);
        setAlertMsg({ type: 'error', text: err?.data?.error || 'Animal scan failed.' });
      }
    } finally {
      setLoadingScan(false);
    }
  };

  const handleUpdateStatus = async (statusVal) => {
    if (!scannedAnimal) return;

    try {
      const res = await updateAnimalHealth(scannedAnimal.id, { health_status: statusVal });
      setScannedAnimal(res.animal);
      setAlertMsg({ type: 'success', text: tLocal.healthUpdateSuccess });
      fetchAnimals();
    } catch (err) {
      setAlertMsg({ type: 'error', text: 'Failed to update health status.' });
    }
  };

  const handleToggleSuspicious = async (val) => {
    if (!scannedAnimal) return;

    try {
      const res = await updateAnimalHealth(scannedAnimal.id, { suspicious_movement: val });
      setScannedAnimal(res.animal);
      setAlertMsg({ type: 'success', text: tLocal.healthUpdateSuccess });
      fetchAnimals();
    } catch (err) {
      setAlertMsg({ type: 'error', text: 'Failed to update alert status.' });
    }
  };

  const handleCertifyVaccine = (type, action) => {
    if (!scannedAnimal) return;
    const tag = scannedAnimal.rfid_tag;
    const updated = { ...vaccineStamps };
    
    if (!updated[tag]) {
      updated[tag] = { fmd: false, brucellosis: false, fmdDate: '', brucellosisDate: '' };
    }

    if (type === 'fmd') {
      updated[tag].fmd = action;
      updated[tag].fmdDate = action ? new Date().toISOString().split('T')[0] : '';
    } else {
      updated[tag].brucellosis = action;
      updated[tag].brucellosisDate = action ? new Date().toISOString().split('T')[0] : '';
    }

    setVaccineStamps(updated);
    localStorage.setItem('agrigov_vaccine_stamps', JSON.stringify(updated));
  };

  // Compute stats
  const totalRegistered = animals.length;
  const activeQuarantine = animals.filter(a => a.health_status?.toLowerCase() === 'quarantine').length;
  const sickCount = animals.filter(a => a.health_status?.toLowerCase() === 'sick').length;
  
  let certifiedCount = 0;
  animals.forEach(a => {
    const stamp = vaccineStamps[a.rfid_tag];
    if (stamp) {
      if (stamp.fmd) certifiedCount++;
      if (stamp.brucellosis) certifiedCount++;
    }
  });
  const pendingVaccinations = Math.max(0, (totalRegistered * 2) - certifiedCount);

  const activeStamp = scannedAnimal ? (vaccineStamps[scannedAnimal.rfid_tag] || { fmd: false, brucellosis: false, fmdDate: '', brucellosisDate: '' }) : null;

  return (
    <div className="bg-gradient-to-br from-[#f3f6f1] via-[#ebf0e6] to-[#e4ebd9] text-gray-900 min-h-screen antialiased font-sans flex flex-col">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-md border-b border-[#386a20]/10 px-6 py-4 flex items-center justify-between sticky top-0 z-40 shadow-sm no-print">
        <div className="flex items-center gap-3">
          <div className="bg-[#386a20] p-2.5 rounded-xl text-white flex items-center justify-center shadow-md">
            <span className="material-symbols-outlined text-2xl">medical_services</span>
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-[#1a380f] tracking-tight">{tLocal.title}</h1>
            <p className="text-xs text-gray-500 font-bold">{tLocal.subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <LanguageSwitcher />
          <NotificationDropdown role="admin" />
          <div className="h-8 w-px bg-gray-200"></div>

          <div className="flex items-center gap-3 bg-white/90 px-3.5 py-1.5 rounded-xl border border-[#386a20]/10 shadow-sm">
            <div className="w-8 h-8 rounded-lg bg-[#386a20]/10 text-[#386a20] flex items-center justify-center font-black text-sm">
              {vetInitials}
            </div>
            <div className="hidden md:block">
              <p className="text-xs font-black text-[#1a380f] leading-tight">{vetName}</p>
              <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Veterinary Officer</p>
            </div>
          </div>

          <button onClick={handleLogout} className="flex items-center gap-2 text-red-600 hover:bg-red-50 px-3 py-2 rounded-xl transition-all font-bold text-sm">
            <span className="material-symbols-outlined text-lg">logout</span>
            <span className="hidden lg:inline">{tLocal.logout}</span>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 p-6 max-w-7xl w-full mx-auto space-y-6">
        
        {/* Alerts Notification Banner */}
        {alertMsg.text && (
          <div className={`p-4 rounded-2xl flex items-start gap-3 border shadow-sm animate-in slide-in-from-top duration-300 no-print ${
            alertMsg.type === 'success' 
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800' 
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}>
            <span className="material-symbols-outlined mt-0.5">
              {alertMsg.type === 'success' ? 'check_circle' : 'error'}
            </span>
            <div>
              <p className="font-bold text-sm leading-tight">{alertMsg.text}</p>
            </div>
          </div>
        )}

        {/* 1. Veterinary-Only Stats Grid */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6 no-print">
          <div className="bg-white/80 backdrop-blur-md p-6 rounded-[2rem] border border-[#386a20]/10 shadow-sm relative overflow-hidden group hover:shadow-md transition-shadow">
            <div className="absolute top-0 right-0 p-8 bg-[#386a20]/5 rounded-full -mr-8 -mt-8 blur-xl"></div>
            <div className="p-3 bg-blue-50 text-blue-700 rounded-2xl w-fit mb-4 relative z-10">
              <span className="material-symbols-outlined">pets</span>
            </div>
            <p className="text-gray-400 text-[10px] font-black uppercase tracking-wider mb-1 relative z-10">{tLocal.totalAnimals}</p>
            <h3 className="text-3xl font-black text-[#1a380f] relative z-10">
              {loadingStats ? <span className="animate-pulse">...</span> : totalRegistered}
            </h3>
          </div>

          <div className="bg-white/80 backdrop-blur-md p-6 rounded-[2rem] border border-[#386a20]/10 shadow-sm relative overflow-hidden group hover:shadow-md transition-shadow">
            <div className="absolute top-0 right-0 p-8 bg-amber-500/5 rounded-full -mr-8 -mt-8 blur-xl"></div>
            <div className="p-3 bg-amber-50 text-amber-700 rounded-2xl w-fit mb-4 relative z-10">
              <span className="material-symbols-outlined">health_and_safety</span>
            </div>
            <p className="text-gray-400 text-[10px] font-black uppercase tracking-wider mb-1 relative z-10">{tLocal.activeQuarantine}</p>
            <h3 className="text-3xl font-black text-[#1a380f] relative z-10">
              {loadingStats ? <span className="animate-pulse">...</span> : activeQuarantine}
              {sickCount > 0 && <span className="text-xs text-rose-500 font-bold ml-2">({sickCount} Sick)</span>}
            </h3>
          </div>

          <div className="bg-white/80 backdrop-blur-md p-6 rounded-[2rem] border border-[#386a20]/10 shadow-sm relative overflow-hidden group hover:shadow-md transition-shadow">
            <div className="absolute top-0 right-0 p-8 bg-[#386a20]/5 rounded-full -mr-8 -mt-8 blur-xl"></div>
            <div className="p-3 bg-[#386a20]/10 text-[#386a20] rounded-2xl w-fit mb-4 relative z-10">
              <span className="material-symbols-outlined">vaccines</span>
            </div>
            <p className="text-gray-400 text-[10px] font-black uppercase tracking-wider mb-1 relative z-10">{tLocal.pendingVaccines}</p>
            <h3 className="text-3xl font-black text-[#1a380f] relative z-10">
              {loadingStats ? <span className="animate-pulse">...</span> : pendingVaccinations}
            </h3>
          </div>
        </section>

        {/* 2. Interactive Veterinary Dashboard Modules */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* LEFT COLUMN: Registration Form (4 cols) */}
          <div className="lg:col-span-5 space-y-6 no-print">
            <section className="bg-white/80 backdrop-blur-md p-6 rounded-[2rem] border border-[#386a20]/10 shadow-sm flex flex-col">
              <div className="flex items-center gap-3 mb-6">
                <span className="material-symbols-outlined text-[#386a20]">app_registration</span>
                <h2 className="text-lg font-black text-[#1a380f]">{tLocal.registerAnimal}</h2>
              </div>

              <form onSubmit={handleRegisterSubmit} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-black uppercase text-gray-500">{tLocal.tagId} *</label>
                  <input 
                    type="text" 
                    required 
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-medium outline-none focus:border-[#386a20] focus:ring-2 focus:ring-[#386a20]/5"
                    placeholder="e.g. DZ-005-2026"
                    value={regRfid} 
                    onChange={e => setRegRfid(e.target.value)}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-black uppercase text-gray-500">{tLocal.internalId} *</label>
                  <input 
                    type="text" 
                    required 
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-medium outline-none focus:border-[#386a20] focus:ring-2 focus:ring-[#386a20]/5"
                    placeholder="e.g. DZ-ANIMAL-1234"
                    value={regInternalId} 
                    onChange={e => setRegInternalId(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-black uppercase text-gray-500">{tLocal.species} *</label>
                    <select 
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-medium outline-none focus:border-[#386a20] focus:ring-2"
                      value={regSpecies} 
                      onChange={e => setRegSpecies(e.target.value)}
                    >
                      <option value="Sheep">{tLocal.sheep}</option>
                      <option value="Cow">{tLocal.cow}</option>
                      <option value="Goat">{tLocal.goat}</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-black uppercase text-gray-500">{tLocal.breed} *</label>
                    <input 
                      type="text" 
                      required 
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-medium outline-none focus:border-[#386a20]"
                      placeholder="Ouled Djelal"
                      value={regBreed} 
                      onChange={e => setRegBreed(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-black uppercase text-gray-500">{tLocal.owner} *</label>
                  <input 
                    type="text" 
                    required 
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-medium outline-none focus:border-[#386a20]"
                    placeholder="farmer@gmail.com or User ID"
                    value={regOwner} 
                    onChange={e => setRegOwner(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-black uppercase text-gray-500">{tLocal.birthdate} *</label>
                    <input 
                      type="date" 
                      required 
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-medium outline-none focus:border-[#386a20]"
                      value={regBirthdate} 
                      onChange={e => setRegBirthdate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-black uppercase text-gray-500">{tLocal.healthStatus} *</label>
                    <select 
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-medium outline-none focus:border-[#386a20]"
                      value={regHealthStatus} 
                      onChange={e => setRegHealthStatus(e.target.value)}
                    >
                      <option value="Healthy">{tLocal.healthy}</option>
                      <option value="Sick">{tLocal.sick}</option>
                      <option value="Quarantine">{tLocal.quarantine}</option>
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submittingReg}
                  className="w-full bg-[#386a20] text-white py-3 rounded-xl font-bold shadow-md hover:bg-[#2d5519] transition-all flex items-center justify-center gap-2 cursor-pointer mt-4"
                >
                  <span className="material-symbols-outlined text-lg">check_circle</span>
                  {submittingReg ? 'Registering...' : tLocal.submitRegistration}
                </button>
              </form>
            </section>
          </div>

          {/* RIGHT COLUMN: RFID Scanner, Health Card & Vaccination Logs (7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            
            {/* RFID Scanner simulator bar */}
            <section className="bg-white/80 backdrop-blur-md p-6 rounded-[2rem] border border-[#386a20]/10 shadow-sm space-y-4 no-print">
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined text-[#386a20]">radar</span>
                <div>
                  <h2 className="text-base font-black text-[#1a380f]">{tLocal.scannerTitle}</h2>
                  <p className="text-xs text-gray-400 font-bold">{tLocal.scannerSub}</p>
                </div>
              </div>

              {/* Tag Quick Select */}
              <div className="flex flex-wrap gap-2 pt-2">
                {mockTags.map(mt => (
                  <button
                    key={mt.tag}
                    onClick={() => handleScan(mt.tag)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      searchRfid === mt.tag
                        ? 'bg-[#386a20] text-white border-transparent shadow-sm'
                        : 'bg-white text-[#386a20] border-[#386a20]/20 hover:border-[#386a20] hover:bg-[#386a20]/5'
                    }`}
                  >
                    {mt.tag}
                  </button>
                ))}
              </div>

              {/* Search input field */}
              <div className="flex gap-2">
                <input
                  type="text"
                  className="flex-1 bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-medium outline-none focus:border-[#386a20]"
                  placeholder={tLocal.searchPlaceholder}
                  value={searchRfid}
                  onChange={e => setSearchRfid(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleScan()}
                />
                <button
                  onClick={() => handleScan()}
                  disabled={loadingScan}
                  className="bg-[#386a20] hover:bg-[#2d5519] text-white px-5 rounded-xl font-bold flex items-center justify-center transition-all cursor-pointer gap-1 text-sm shadow-sm"
                >
                  <span className="material-symbols-outlined text-lg">search</span>
                  Scan
                </button>
              </div>
            </section>

            {/* Profile Health Card & Vaccination Logs */}
            {scannedAnimal ? (
              <div className="space-y-6 animate-in fade-in duration-300">
                {/* Feature 1: Digital Health Card */}
                <section className="bg-white/80 backdrop-blur-md p-6 rounded-[2rem] border border-[#386a20]/10 shadow-sm space-y-6 relative overflow-hidden no-print">
                  
                  <div className="absolute top-0 right-0 bg-[#386a20]/10 px-5 py-2.5 rounded-bl-[1.5rem] flex items-center gap-1.5 border-l border-b border-[#386a20]/5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
                    <span className="text-[10px] font-black text-[#386a20] uppercase tracking-wider">LIVE DATA</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="material-symbols-outlined text-[#386a20] text-3xl">badge</span>
                    <div>
                      <h2 className="text-lg font-black text-[#1a380f]">{tLocal.healthCardTitle}</h2>
                      <p className="text-xs text-gray-500 font-bold">{scannedAnimal.rfid_tag}</p>
                    </div>
                  </div>

                  {/* Animal Info Layout */}
                  <div className="grid grid-cols-2 gap-x-6 gap-y-4 bg-gray-50/50 p-4 rounded-2xl border border-gray-100">
                    <div>
                      <p className="text-[10px] text-gray-400 uppercase font-black">{tLocal.species}</p>
                      <p className="text-sm font-bold text-gray-800">{scannedAnimal.species}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-gray-400 uppercase font-black">{tLocal.breed}</p>
                      <p className="text-sm font-bold text-gray-800">{scannedAnimal.breed}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-gray-400 uppercase font-black">{tLocal.farmer}</p>
                      <p className="text-sm font-bold text-gray-800">{scannedAnimal.farmer_name || scannedAnimal.farmer || 'N/A'}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-gray-400 uppercase font-black">{tLocal.birthdate}</p>
                      <p className="text-sm font-bold text-gray-800">{scannedAnimal.birth_date}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-gray-400 uppercase font-black">{tLocal.statusLabel}</p>
                      <span className={`inline-block px-2.5 py-1 rounded-lg text-xs font-black uppercase mt-1 ${
                        scannedAnimal.health_status?.toLowerCase() === 'healthy'
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          : scannedAnimal.health_status?.toLowerCase() === 'sick'
                          ? 'bg-rose-100 text-rose-800 border border-rose-200 animate-pulse'
                          : 'bg-amber-100 text-amber-800 border border-amber-200'
                      }`}>
                        {scannedAnimal.health_status || 'Healthy'}
                      </span>
                    </div>
                    <div>
                      <p className="text-[10px] text-gray-400 uppercase font-black">{tLocal.movementAlert}</p>
                      <span className={`inline-block px-2.5 py-1 rounded-lg text-xs font-black uppercase mt-1 ${
                        scannedAnimal.suspicious_movement
                          ? 'bg-red-100 text-red-800 border border-red-200 animate-pulse'
                          : 'bg-slate-100 text-slate-700 border border-slate-200'
                      }`}>
                        {scannedAnimal.suspicious_movement ? '⚠️ SUSPICIOUS' : '✅ SAFE'}
                      </span>
                    </div>
                  </div>

                  {/* Health controls */}
                  <div className="space-y-3 pt-2">
                    <p className="text-xs font-black uppercase text-gray-400">Veterinarian Health Controls</p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => handleUpdateStatus('Healthy')}
                        className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          scannedAnimal.health_status === 'Healthy'
                            ? 'bg-emerald-600 text-white shadow-sm'
                            : 'bg-white text-emerald-700 border border-emerald-100 hover:bg-emerald-50'
                        }`}
                      >
                        <span className="material-symbols-outlined text-base">check_circle</span>
                        {tLocal.setHealthy}
                      </button>
                      <button
                        onClick={() => handleUpdateStatus('Sick')}
                        className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          scannedAnimal.health_status === 'Sick'
                            ? 'bg-rose-600 text-white shadow-sm'
                            : 'bg-white text-rose-700 border border-rose-100 hover:bg-rose-50'
                        }`}
                      >
                        <span className="material-symbols-outlined text-base">sick</span>
                        {tLocal.setSick}
                      </button>
                      <button
                        onClick={() => handleUpdateStatus('Quarantine')}
                        className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          scannedAnimal.health_status === 'Quarantine'
                            ? 'bg-amber-600 text-white shadow-sm shadow-amber-600/10'
                            : 'bg-white text-amber-700 border border-amber-100 hover:bg-amber-50'
                        }`}
                      >
                        <span className="material-symbols-outlined text-base">health_and_safety</span>
                        {tLocal.setQuarantine}
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2">
                      {scannedAnimal.suspicious_movement ? (
                        <button
                          onClick={() => handleToggleSuspicious(false)}
                          className="flex items-center gap-1.5 px-4 py-2.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-bold hover:bg-emerald-100 transition-all cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-base">verified_user</span>
                          {tLocal.clearSuspicious}
                        </button>
                      ) : (
                        <button
                          onClick={() => handleToggleSuspicious(true)}
                          className="flex items-center gap-1.5 px-4 py-2.5 bg-rose-50 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold hover:bg-rose-100 transition-all cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-base">gpp_maybe</span>
                          {tLocal.flagSuspicious}
                        </button>
                      )}
                    </div>
                  </div>
                </section>

                {/* Feature 2: Stylized Arabic/English Vaccination Logs */}
                <section className="bg-white/80 backdrop-blur-md p-6 rounded-[2rem] border border-[#386a20]/10 shadow-sm space-y-4 no-print">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="material-symbols-outlined text-[#386a20]">vaccines</span>
                      <h2 className="text-base font-black text-[#1a380f]">{tLocal.vaccinationLogTitle}</h2>
                    </div>
                  </div>

                  <div className="overflow-hidden border border-gray-100 rounded-2xl">
                    <table className="w-full border-collapse text-left text-sm text-gray-500">
                      <thead className="bg-[#386a20]/5 text-xs text-[#1a380f] uppercase font-black">
                        <tr>
                          <th className="px-6 py-3">{tLocal.vaccineName}</th>
                          <th className="px-6 py-3">{tLocal.vaccineDate}</th>
                          <th className="px-6 py-3">{tLocal.vaccineStatus}</th>
                          <th className="px-6 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 bg-white">
                        {/* FMD Vaccine Row */}
                        <tr className="hover:bg-gray-50/50">
                          <td className="px-6 py-4 font-bold text-gray-800">{tLocal.fmdName}</td>
                          <td className="px-6 py-4 text-xs font-semibold">{activeStamp?.fmd ? activeStamp.fmdDate : '—'}</td>
                          <td className="px-6 py-4">
                            {activeStamp?.fmd ? (
                              <div className="flex flex-col gap-0.5">
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200 w-fit">
                                  <span className="material-symbols-outlined text-xs">verified</span>
                                  {tLocal.certified}
                                </span>
                                <span className="text-[9px] text-[#386a20] font-black bg-[#386a20]/5 px-2 py-0.5 rounded border border-[#386a20]/10 mt-1 uppercase w-fit tracking-wider">
                                  {tLocal.stampText}
                                </span>
                              </div>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-100">
                                <span className="material-symbols-outlined text-xs font-black">warning</span>
                                {tLocal.notCertified}
                              </span>
                            )}
                          </td>
                          <td className="px-6 py-4 text-right">
                            {activeStamp?.fmd ? (
                              <button
                                onClick={() => handleCertifyVaccine('fmd', false)}
                                className="text-rose-600 hover:bg-rose-50 px-3 py-1 rounded-lg text-xs font-bold border border-rose-100 transition-colors cursor-pointer"
                              >
                                {tLocal.decertifyBtn}
                              </button>
                            ) : (
                              <button
                                onClick={() => handleCertifyVaccine('fmd', true)}
                                className="text-[#386a20] hover:bg-[#386a20]/10 px-3 py-1 rounded-lg text-xs font-bold border border-[#386a20]/20 transition-colors cursor-pointer"
                              >
                                {tLocal.certifyBtn}
                              </button>
                            )}
                          </td>
                        </tr>

                        {/* Brucellosis Vaccine Row */}
                        <tr className="hover:bg-gray-50/50">
                          <td className="px-6 py-4 font-bold text-gray-800">{tLocal.brucellosisName}</td>
                          <td className="px-6 py-4 text-xs font-semibold">{activeStamp?.brucellosis ? activeStamp.brucellosisDate : '—'}</td>
                          <td className="px-6 py-4">
                            {activeStamp?.brucellosis ? (
                              <div className="flex flex-col gap-0.5">
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200 w-fit">
                                  <span className="material-symbols-outlined text-xs">verified</span>
                                  {tLocal.certified}
                                </span>
                                <span className="text-[9px] text-[#386a20] font-black bg-[#386a20]/5 px-2 py-0.5 rounded border border-[#386a20]/10 mt-1 uppercase w-fit tracking-wider">
                                  {tLocal.stampText}
                                </span>
                              </div>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-100">
                                <span className="material-symbols-outlined text-xs font-black">warning</span>
                                {tLocal.notCertified}
                              </span>
                            )}
                          </td>
                          <td className="px-6 py-4 text-right">
                            {activeStamp?.brucellosis ? (
                              <button
                                onClick={() => handleCertifyVaccine('brucellosis', false)}
                                className="text-rose-600 hover:bg-rose-50 px-3 py-1 rounded-lg text-xs font-bold border border-rose-100 transition-colors cursor-pointer"
                              >
                                {tLocal.decertifyBtn}
                              </button>
                            ) : (
                              <button
                                onClick={() => handleCertifyVaccine('brucellosis', true)}
                                className="text-[#386a20] hover:bg-[#386a20]/10 px-3 py-1 rounded-lg text-xs font-bold border border-[#386a20]/20 transition-colors cursor-pointer"
                              >
                                {tLocal.certifyBtn}
                              </button>
                            )}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </section>

                {/* Feature 4: Official Veterinary Health Report */}
                <section className="bg-white/80 backdrop-blur-md p-6 rounded-[2rem] border border-[#386a20]/10 shadow-sm space-y-4 no-print">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="material-symbols-outlined text-[#386a20] text-3xl">description</span>
                      <div>
                        <h2 className="text-base font-black text-[#1a380f]">{tLocal.reportTitle}</h2>
                        <p className="text-xs text-gray-400 font-bold">{tLocal.reportSub}</p>
                      </div>
                    </div>
                    {/* Top Print Button */}
                    <button
                      onClick={() => window.print()}
                      className="bg-[#386a20] hover:bg-[#2d5519] text-white px-4 py-2 rounded-xl font-bold flex items-center gap-2 transition-all cursor-pointer text-xs shadow-sm"
                    >
                      <span className="material-symbols-outlined text-base">print</span>
                      {tLocal.printReportBtn}
                    </button>
                  </div>

                  <div className="border border-gray-100 rounded-2xl p-4 bg-gray-50/50 space-y-4">
                    <h3 className="text-sm font-black text-[#1a380f] border-b border-[#386a20]/10 pb-2 flex items-center justify-between">
                      <span>{tLocal.reportHeader}</span>
                      <span className="text-xs text-gray-400 font-bold font-mono">No. {scannedAnimal.rfid_tag}-REP</span>
                    </h3>

                    {/* Dynamic warning banner */}
                    {scannedAnimal.health_status?.toLowerCase() === 'quarantine' || scannedAnimal.health_status?.toLowerCase() === 'sick' || scannedAnimal.suspicious_movement ? (
                      <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-bold leading-relaxed flex gap-2.5">
                        <span className="material-symbols-outlined text-rose-600 shrink-0">gpp_maybe</span>
                        <p>{tLocal.safetyWarning}</p>
                      </div>
                    ) : (
                      <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-bold leading-relaxed flex gap-2.5">
                        <span className="material-symbols-outlined text-emerald-600 shrink-0">check_circle</span>
                        <p>{tLocal.complianceNote}</p>
                      </div>
                    )}

                    {/* Text Area for Observations */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-black uppercase text-gray-500 flex items-center gap-1">
                        <span className="material-symbols-outlined text-xs">edit_note</span>
                        {tLocal.observationsLabel}
                      </label>
                      <textarea
                        className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 text-sm font-medium outline-none focus:border-[#386a20] min-h-[120px] resize-y"
                        placeholder={tLocal.observationsPlaceholder}
                        value={observations}
                        onChange={e => setObservations(e.target.value)}
                      />
                    </div>
                  </div>
                </section>

                {/* Feature 3: Live Spatial GPS Tracking Map */}
                <section className="bg-white/80 backdrop-blur-md p-6 rounded-[2rem] border border-[#386a20]/10 shadow-sm space-y-4 no-print">
                  <div className="flex items-center gap-3">
                    <span className="material-symbols-outlined text-[#386a20]">map</span>
                    <div>
                      <h2 className="text-base font-black text-[#1a380f]">{tLocal.mapTitle}</h2>
                      <p className="text-xs text-gray-400 font-bold">{tLocal.mapSub}</p>
                    </div>
                  </div>

                  {/* Map container */}
                  <div 
                    ref={mapRef} 
                    className="h-72 w-full rounded-2xl overflow-hidden border border-gray-100 shadow-inner z-10"
                    style={{ minHeight: '280px' }}
                  ></div>
                </section>
              </div>
            ) : (
              <div className="bg-white/80 backdrop-blur-md p-10 rounded-[2rem] border border-[#386a20]/10 shadow-sm text-center flex flex-col items-center justify-center gap-3 no-print">
                <span className="material-symbols-outlined text-[#386a20] text-4xl animate-bounce">sensors</span>
                <p className="text-sm font-bold text-gray-500 font-sans">Scan or select a mock RFID tag above to access the Digital Health Profile Card and Vaccine registries.</p>
              </div>
            )}

          </div>

        </div>

      </main>

      {/* Footer */}
      <footer className="bg-white/60 backdrop-blur-md border-t border-[#386a20]/10 py-6 text-center mt-auto text-xs text-gray-400 font-bold no-print">
        <p>© 2026 AgriGov Health & Quarantine Department. Dr. Slatmi Panel.</p>
      </footer>

      {/* Premium Government Print Template - Visible ONLY during print */}
      {scannedAnimal && (
        <div className="hidden print:block w-full max-w-4xl mx-auto p-12 bg-white text-black font-serif border-[12px] border-double border-emerald-800/40 relative min-h-[1050px] flex flex-col justify-between" id="government-health-certificate">
          <div>
            {/* Algerian Government Header */}
            <div className="text-center border-b-2 border-emerald-800 pb-6 mb-8 relative">
              <p className="text-xs font-bold uppercase tracking-wider mb-1 font-sans">{tLocal.govHeaderFr}</p>
              <h1 className="text-lg font-black leading-normal font-sans text-emerald-950 mb-1">{tLocal.govHeaderAr}</h1>
              <p className="text-[10px] text-gray-500 font-sans tracking-widest mt-1">DIRECTION DES SERVICES VÉTÉRINAIRES • مديرية المصالح البيطرية</p>
              
              {/* Certificate Title Badge */}
              <div className="mt-6 inline-block border-2 border-emerald-800 px-6 py-2 bg-emerald-50 text-emerald-950 font-sans font-black text-sm tracking-wide rounded-md">
                {tLocal.certifyTitle} • شهارة صحية رسمية
              </div>
            </div>

            {/* Core Info - Digital Electronic Profile Card */}
            <div className="space-y-6">
              <div className="bg-slate-50 p-6 rounded-xl border border-gray-200">
                <h3 className="text-xs font-sans font-black text-emerald-900 border-b border-gray-200 pb-2 mb-4 uppercase tracking-wider flex items-center justify-between">
                  <span>I. Livestock Digital Identity • الهوية الرقمية للمواشي</span>
                  <span className="font-mono text-gray-600">ID: {scannedAnimal.rfid_tag}</span>
                </h3>
                <div className="grid grid-cols-2 gap-y-3 text-xs font-sans">
                  <div>
                    <span className="font-black text-gray-500 block">Species / الفصيلة:</span>
                    <span className="font-bold text-gray-900 text-sm">{scannedAnimal.species}</span>
                  </div>
                  <div>
                    <span className="font-black text-gray-500 block">Breed / السلالة:</span>
                    <span className="font-bold text-gray-900 text-sm">{scannedAnimal.breed}</span>
                  </div>
                  <div>
                    <span className="font-black text-gray-500 block">Owner / المالك:</span>
                    <span className="font-bold text-gray-900 text-sm">{scannedAnimal.farmer_name || scannedAnimal.farmer || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="font-black text-gray-500 block">Birthdate / تاريخ الميلاد:</span>
                    <span className="font-bold text-gray-900 text-sm">{scannedAnimal.birth_date}</span>
                  </div>
                  <div>
                    <span className="font-black text-gray-500 block">Health Status / الحالة الصحية:</span>
                    <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase border mt-0.5 ${
                      scannedAnimal.health_status?.toLowerCase() === 'healthy'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : scannedAnimal.health_status?.toLowerCase() === 'sick'
                        ? 'bg-rose-50 text-rose-800 border-rose-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}>
                      {scannedAnimal.health_status || 'Healthy'}
                    </span>
                  </div>
                  <div>
                    <span className="font-black text-gray-500 block">Movement Status / حالة التتبع الجغرافي:</span>
                    <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase border mt-0.5 ${
                      scannedAnimal.suspicious_movement
                        ? 'bg-rose-50 text-rose-800 border-rose-200'
                        : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    }`}>
                      {scannedAnimal.suspicious_movement ? '⚠️ SUSPICIOUS MOVEMENT ALERT' : '✅ COMPLIANT / SAFE'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Vaccination Log */}
              <div className="bg-slate-50 p-6 rounded-xl border border-gray-200">
                <h3 className="text-xs font-sans font-black text-emerald-900 border-b border-gray-200 pb-2 mb-4 uppercase tracking-wider">
                  II. Ministry Certified Vaccinations • سجل التلقيحات المعتمد
                </h3>
                <table className="w-full text-left text-xs font-sans">
                  <thead>
                    <tr className="border-b border-gray-300 text-gray-500 font-black">
                      <th className="py-2">{tLocal.vaccineName}</th>
                      <th className="py-2">{tLocal.vaccineDate}</th>
                      <th className="py-2">{tLocal.vaccineStatus}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-gray-200">
                      <td className="py-2.5 font-bold text-gray-900">{tLocal.fmdName}</td>
                      <td className="py-2.5">{activeStamp?.fmd ? activeStamp.fmdDate : '—'}</td>
                      <td className="py-2.5">
                        {activeStamp?.fmd ? (
                          <span className="text-emerald-700 font-bold uppercase tracking-wider">✓ Certified ({tLocal.stampText})</span>
                        ) : (
                          <span className="text-rose-700 font-bold uppercase tracking-wider">⚠️ Unvaccinated</span>
                        )}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 font-bold text-gray-900">{tLocal.brucellosisName}</td>
                      <td className="py-2.5">{activeStamp?.brucellosis ? activeStamp.brucellosisDate : '—'}</td>
                      <td className="py-2.5">
                        {activeStamp?.brucellosis ? (
                          <span className="text-emerald-700 font-bold uppercase tracking-wider">✓ Certified ({tLocal.stampText})</span>
                        ) : (
                          <span className="text-rose-700 font-bold uppercase tracking-wider">⚠️ Unvaccinated</span>
                        )}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Health Report Warnings & Observations */}
              <div className="bg-slate-50 p-6 rounded-xl border border-gray-200">
                <h3 className="text-xs font-sans font-black text-emerald-900 border-b border-gray-200 pb-2 mb-4 uppercase tracking-wider">
                  III. Diagnostics & Veterinary Observations • التقرير والملاحظات الطبية
                </h3>
                
                {/* Dynamic warning banner */}
                {scannedAnimal.health_status?.toLowerCase() === 'quarantine' || scannedAnimal.health_status?.toLowerCase() === 'sick' || scannedAnimal.suspicious_movement ? (
                  <div className="p-3 mb-4 bg-rose-50 border border-rose-300 text-rose-900 rounded-lg text-[10px] font-sans font-bold leading-relaxed">
                    {tLocal.safetyWarning}
                  </div>
                ) : (
                  <div className="p-3 mb-4 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-lg text-[10px] font-sans font-bold leading-relaxed">
                    {tLocal.complianceNote}
                  </div>
                )}

                <div className="space-y-2 mt-2">
                  <span className="text-xs font-black uppercase text-gray-500 block font-sans">
                    Observations & Directives:
                  </span>
                  <div className="bg-white p-4 rounded-lg border border-gray-200 min-h-[140px] whitespace-pre-wrap text-sm text-gray-900 font-serif leading-relaxed italic">
                    {observations || "No observations written by the medical officer."}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Stamp/Signature layout section at the bottom */}
          <div className="flex justify-between items-end border-t border-emerald-900 pt-8 mt-12 font-sans">
            <div className="text-xs text-gray-500">
              <p>Generated via AgriGov National Veterinary System</p>
              <p>Date: {new Date().toLocaleDateString('fr-FR')} • Time: {new Date().toLocaleTimeString('fr-FR')}</p>
              <p className="mt-2 font-mono text-[9px]">Hash: {scannedAnimal.rfid_tag}-{new Date().getTime()}</p>
            </div>
            
            <div className="text-center relative">
              <p className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">{tLocal.signatureTitle}</p>
              <div className="w-48 h-20 border-2 border-dashed border-emerald-800/40 rounded-xl flex items-center justify-center relative bg-emerald-50/20">
                {/* Official Circular Stamp Simulation */}
                <div className="absolute w-24 h-24 border-2 border-emerald-900/60 rounded-full flex flex-col items-center justify-center text-[7px] text-emerald-900/60 font-black uppercase select-none pointer-events-none rotate-12 scale-90 border-double p-1 text-center bg-white/20 backdrop-blur-[1px]">
                  <span>REPUBLIQUE ALGERIENNE</span>
                  <span className="border-t border-b border-emerald-900/30 py-0.5 my-0.5 w-full">VÉTÉRINAIRE OFFICIELE</span>
                  <span>MINISTÈRE FLD</span>
                </div>
                {/* Signature Font */}
                <span className="font-serif italic text-xl font-bold text-[#1a380f] tracking-wide relative z-10 select-none">
                  Dr. Slatmi
                </span>
              </div>
              <p className="text-[10px] text-gray-500 font-bold mt-2">Dr. Hassib Slatmi (Veterinary Director)</p>
            </div>
          </div>
        </div>
      )}

      {/* Print Specific CSS Overrides */}
      <style>{`
        @media print {
          /* Hide all main elements */
          header, footer, nav, aside, form, button, select, input, textarea,
          .no-print,
          #leaflet-map,
          .leaflet-control-container,
          .leaflet-pane,
          .leaflet-top,
          .leaflet-bottom,
          main > section,
          main > div {
            display: none !important;
          }

          /* Ensure body background is white and text is black */
          body, html, #root, main {
            background: white !important;
            color: black !important;
            padding: 0 !important;
            margin: 0 !important;
            width: 100% !important;
            height: auto !important;
          }

          /* Display the print-only container and set size */
          .print\\:block {
            display: block !important;
          }

          /* Avoid page break split inside sections */
          #government-health-certificate {
            page-break-inside: avoid !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 2.5rem !important;
            box-shadow: none !important;
            border: 10px double #064e3b !important;
          }
        }
      `}</style>
    </div>
  );
}
