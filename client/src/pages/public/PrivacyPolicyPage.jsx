import React from 'react';
import Navbar from '../../components/public/Navbar';
import Footer from '../../components/public/Footer';
import { Shield, Lock, Eye, CheckCircle2, UserCheck, KeyRound } from 'lucide-react';
import useSEO from '../../hooks/useSEO';

export default function PrivacyPolicyPage() {
  useSEO({
    title: 'Privacy Policy | ZyperGo Logistics',
    description: 'Learn how ZyperGo collects, encrypts, and protects your personal identity, geolocation, and payment information under Indian DPDP regulations.',
    keywords: 'privacy policy, data security, location privacy, customer data, zypergo privacy'
  });

  const privacyPoints = [
    {
      num: 1,
      title: "Data Controller Identity & Scope",
      desc: "This Privacy Policy governs the processing of personal data collected through the ZyperGo platform, mobile apps (Customer, Captain, Hub), and website operated by ZyperGo Logistics. We act as data controller and data fiduciary under applicable privacy regulations."
    },
    {
      num: 2,
      title: "Personal Information We Collect",
      desc: "When registering or booking deliveries, we collect direct identification details including your full name, verified mobile phone number, email address, profile photograph, and business registration numbers (GSTIN/PAN) for commercial accounts."
    },
    {
      num: 3,
      title: "Real-Time GPS & Background Location Telemetry",
      desc: "For Customers, ZyperGo accesses precise foreground GPS location only when you tap Locate Me while using the app to detect your pickup address. For Delivery Captains/Drivers, ZyperGo collects precise GPS coordinates, speed, and heading—including in the background even when the app is closed or not in use—to enable nearby order matching, turn-by-turn navigation, and live shipment tracking shared with assigned Customers, Hubs, and ZyperGo Dispatch/Admin."
    },
    {
      num: 4,
      title: "Captain, Driver & Helper KYC Documentation",
      desc: "To guarantee cargo security and regulatory compliance, we collect Captain identification documents including Driving Licenses, Vehicle Registration Certificates (RC), Commercial Vehicle Insurance, Pollution Under Control (PUC) certificates, and Aadhaar/PAN cards."
    },
    {
      num: 5,
      title: "Consignment & Delivery Address Data",
      desc: "We collect precise pickup addresses, delivery landmarks, pin codes, recipient contact names, and phone numbers. This information is shared strictly with the assigned Captain for the sole purpose of cargo collection and transit completion."
    },
    {
      num: 6,
      title: "Device Identifiers, Logs & Diagnostics",
      desc: "We automatically record technical telemetry such as smartphone hardware model, operating system version, browser type, IP address, unique device IDs, push notification FCM tokens, and app crash analytics to ensure software stability and crash troubleshooting."
    },
    {
      num: 7,
      title: "Payment Processing & Financial Privacy",
      desc: "ZyperGo does NOT store full credit/debit card numbers or net banking passwords on our servers. All financial transactions are securely tokenized and handled by RBI-authorized payment aggregators (e.g., Razorpay/Stripe) adhering to PCI-DSS Level 1 security standards."
    },
    {
      num: 8,
      title: "Purpose of Processing & Operational Uses",
      desc: "Your data is used strictly to match shipments with nearby vehicles, calculate dynamic delivery fares, provide live satellite tracking, send automated SMS/push status updates, prevent fraudulent bookings, and disburse partner earnings."
    },
    {
      num: 9,
      title: "Consignment Handover OTP & Dispute Protection",
      desc: "We generate short-lived, encrypted 4-digit One-Time Passwords (OTPs) for pickup and drop verifications. OTP records serve as non-repudiable cryptographic proof of cargo handover and protect both senders and drivers against fraudulent claims."
    },
    {
      num: 10,
      title: "Phone Number Masking & Communication Privacy",
      desc: "To protect individual user privacy, in-app calling and customer-driver telephone communication channels utilize virtual number masking where available, preventing unauthorized retention of private phone numbers after delivery conclusion."
    },
    {
      num: 11,
      title: "Third-Party Service Providers & Cloud Partners",
      desc: "We share limited operational data with trusted infrastructure providers including Amazon Web Services (AWS) for secure cloud hosting, Google Maps Platform for geocoding and routing, Firebase/Expo for push alerts, and Twilio/MSG91 for transactional SMS."
    },
    {
      num: 12,
      title: "Cookies, Web Storage & Cache Technologies",
      desc: "Our web platforms use necessary session cookies and browser localStorage to preserve user authentication tokens, active portal settings, vehicle preferences, and offline caching. We do not use third-party invasive cross-site tracking cookies."
    },
    {
      num: 13,
      title: "Data Encryption in Transit & at Rest",
      desc: "All network communication between your device and ZyperGo cloud servers is encrypted using modern Transport Layer Security (TLS 1.3 / HTTPS). Database storage utilizes Advanced Encryption Standard (AES-256) with strict role-based access control (RBAC)."
    },
    {
      num: 14,
      title: "Data Retention & Archival Schedules",
      desc: "We retain delivery records, GPS travel logs, and financial transaction histories for 7 years to satisfy statutory tax, GST, and audit requirements. Inactive marketing telemetry is pruned or anonymized after 180 days."
    },
    {
      num: 15,
      title: "User Rights: Access, Correction & Deletion",
      desc: "You retain full rights to inspect your personal data, rectify inaccuracies in your profile, export your trip history, and request permanent account deletion via the app settings or by emailing our Data Protection Officer."
    },
    {
      num: 16,
      title: "Digital Personal Data Protection (DPDP) Compliance",
      desc: "ZyperGo complies with the Digital Personal Data Protection Act, 2023 (India) and applicable Information Technology Rules. We process data strictly with explicit consent, practice data minimization, and honor legitimate purpose limitations."
    },
    {
      num: 17,
      title: "Protection of Minors (18+ Standard)",
      desc: "ZyperGo services are exclusively intended for individuals aged 18 and older. We do not knowingly collect personal data from minors. Any minor account identified will be promptly deactivated along with associated data."
    },
    {
      num: 18,
      title: "Government, Law Enforcement & Legal Disclosures",
      desc: "We may disclose personal data to law enforcement agencies or courts of competent jurisdiction solely when compelled by enforceable legal summons, search warrants, or court orders, or to safeguard public safety and prevent serious crime."
    },
    {
      num: 19,
      title: "Corporate Restructuring & Business Transfers",
      desc: "In the event of a merger, acquisition, corporate reorganization, or sale of platform assets, user data may be transferred to the acquiring entity under strict confidentiality agreements that preserve the protections of this Privacy Policy."
    },
    {
      num: 20,
      title: "Policy Updates, Grievance Officer & Contact Details",
      desc: "We may periodically revise this policy to reflect operational or statutory changes. Inquiries, consent revocations, or privacy grievances may be addressed to our designated Grievance Officer at privacy@zypergo.com, ZyperGo Logistics Technologies, Hyderabad, India."
    }
  ];

  return (
    <div className="min-h-screen bg-slate-50 relative overflow-hidden font-sans">
      <Navbar />
      
      {/* Decorative background shapes */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden -z-10 pointer-events-none">
        <div className="absolute top-[-10%] right-[-5%] w-[45%] h-[45%] bg-blue-500/10 rounded-full blur-[120px]"></div>
        <div className="absolute top-[20%] left-[-10%] w-[35%] h-[35%] bg-teal-400/10 rounded-full blur-[100px]"></div>
      </div>

      <div className="pt-32 pb-24 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          
          {/* Header Section */}
          <div className="text-center mb-12">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-3xl bg-blue-100 text-blue-700 mb-5 shadow-sm border border-blue-200">
              <Shield size={32} />
            </div>
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold mb-3 border border-slate-200">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              <span>DPDP Act 2023 Compliant</span>
            </div>
            <h1 className="text-3xl md:text-5xl font-black text-slate-900 mb-3 tracking-tight">
              Privacy Policy
            </h1>
            <p className="text-slate-500 text-sm md:text-base font-medium max-w-xl mx-auto">
              How ZyperGo collects, encrypts, and safeguards your identity, real-time GPS coordinates, and payment information across our platforms.
            </p>
            <p className="text-xs font-bold text-slate-400 mt-2">Effective Date: November 2026 • Version 2.4</p>
          </div>

          {/* Highlights Box */}
          <div className="mb-8 p-4 bg-blue-50/80 border border-blue-200/90 rounded-2xl flex items-start gap-3 shadow-xs">
            <Lock size={20} className="text-blue-700 shrink-0 mt-0.5" />
            <p className="text-xs text-blue-950 leading-relaxed font-medium">
              <strong className="font-black">Privacy Promise:</strong> We never sell your personal data. Location tracking is active strictly during live delivery missions, and all payments are secured by bank-grade 256-bit encryption.
            </p>
          </div>

          {/* 20 Privacy Points Container */}
          <div className="space-y-4">
            {privacyPoints.map((item) => (
              <div 
                key={item.num}
                className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/90 shadow-xs hover:border-blue-300 transition-colors"
              >
                <div className="flex items-start gap-4">
                  <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center font-black text-xs shrink-0 shadow-xs mt-0.5">
                    {item.num}
                  </div>
                  <div className="flex-1">
                    <h2 className="text-base font-black text-slate-900 mb-1.5 tracking-tight flex items-center gap-2">
                      <span>{item.title}</span>
                    </h2>
                    <p className="text-slate-600 text-xs sm:text-sm leading-relaxed font-normal">
                      {item.desc}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Privacy Officer Contact Box */}
          <div className="mt-12 p-6 bg-white rounded-3xl border border-slate-200 text-center shadow-xs">
            <h3 className="text-base font-black text-slate-900 mb-1">Data Protection & Grievance Contact</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto mb-4">
              For consent withdrawal, account deletion requests, or data privacy questions, contact our dedicated Grievance Officer.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <a 
                href="mailto:privacy@zypergo.com" 
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-colors shadow-sm"
              >
                Contact Data Officer: privacy@zypergo.com
              </a>
            </div>
          </div>

        </div>
      </div>

      <Footer />
    </div>
  );
}
