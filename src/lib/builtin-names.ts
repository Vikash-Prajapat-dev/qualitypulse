// Hindi for the names that come with QualityPulse. They are stored in English; a name
// the hospital typed or changed is shown exactly as it was typed.
const hindi: Record<string, string> = {
  // Incident types
  Medication: "दवा",
  Fall: "गिरना",
  Equipment: "उपकरण",
  Procedure: "प्रक्रिया",
  Infection: "संक्रमण",
  Documentation: "दस्तावेज़",
  Communication: "संवाद",
  Other: "अन्य",
  // Demo departments
  Emergency: "आपातकालीन",
  ICU: "आईसीयू",
  "General Ward": "सामान्य वार्ड",
  "Operation Theatre": "ऑपरेशन थिएटर",
  Pharmacy: "फार्मेसी",
  Laboratory: "प्रयोगशाला",
  // Starter indicators
  "Patient falls per 1,000 patient days": "प्रति 1,000 मरीज़-दिन मरीज़ों का गिरना",
  "Medication errors per 1,000 doses": "प्रति 1,000 खुराक दवा की गलतियाँ",
  "Hospital-acquired infections per 1,000 patient days":
    "प्रति 1,000 मरीज़-दिन अस्पताल से लगे संक्रमण",
  "Discharges completed within target time (%)": "तय समय में पूरे हुए डिस्चार्ज (%)",
  "Readmission within 30 days (%)": "30 दिन के भीतर दोबारा भर्ती (%)",
  "Critical equipment downtime (%)": "ज़रूरी उपकरण बंद रहने का समय (%)",
  // Their numerators and denominators
  "Patient falls in the month": "महीने में मरीज़ों के गिरने की संख्या",
  "Inpatient days in the month": "महीने में भर्ती मरीज़-दिन",
  "Medication errors reported": "रिपोर्ट हुई दवा की गलतियाँ",
  "Medication doses given": "दी गई दवा की खुराकें",
  "New hospital-acquired infections": "अस्पताल से लगे नए संक्रमण",
  "Discharges completed within the target time": "तय समय में पूरे हुए डिस्चार्ज",
  "All discharges": "सभी डिस्चार्ज",
  "Patients readmitted within 30 days": "30 दिन के भीतर दोबारा भर्ती मरीज़",
  Discharges: "डिस्चार्ज",
  "Hours critical equipment was out of service": "ज़रूरी उपकरण बंद रहने के घंटे",
  "Hours critical equipment was scheduled for use": "ज़रूरी उपकरण के तय उपयोग के घंटे",
};

export function localName(name: string, locale: string): string {
  return locale === "hi" ? (hindi[name] ?? name) : name;
}
