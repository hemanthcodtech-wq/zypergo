import React from 'react';
import Navbar from '../../components/public/Navbar';
import Footer from '../../components/public/Footer';
import { FileText, CheckCircle2, ShieldCheck, Scale, AlertCircle } from 'lucide-react';
import useSEO from '../../hooks/useSEO';

export default function TermsPage() {
  useSEO({
    title: 'Terms of Service | ZyperGo Logistics',
    description: 'Review the official ZyperGo Terms of Service governing our on-demand parcel, commercial freight, fleet captain, and helper logistics operations.',
    keywords: 'terms of service, logistics terms, delivery agreement, user terms, zypergo policy'
  });

  const termsPoints = [
    {
      num: 1,
      title: "Platform Acceptance & Agreement to Terms",
      desc: "By accessing, downloading, or using the ZyperGo mobile applications (Customer App, Captain App, Hub App) or website (zypergo.com), you unconditionally enter into a legally binding contract and agree to comply with these Terms of Service, Privacy Policy, and any supplemental operational guidelines."
    },
    {
      num: 2,
      title: "Service Scope & Platform Role",
      desc: "ZyperGo is a technology-driven logistics orchestration platform connecting individual and commercial consignors (Senders/Customers) with independent logistics partners (Captains/Drivers/Fleet Owners) and on-demand loading assistance (Helpers/Hamalis) for intra-city on-demand delivery, dedicated freight, and intercity hub-and-spoke transit."
    },
    {
      num: 3,
      title: "User Account Registration & Security",
      desc: "Users must register with an authentic mobile number, valid email, and accurate profile identity. You are solely responsible for maintaining the confidentiality of your credentials, OTPs, and sessions. Any activity conducted under your authenticated account is legally presumed to be authorized by you."
    },
    {
      num: 4,
      title: "Booking, Dispatch & Mission Allocation",
      desc: "Placing a delivery request constitutes an offer to book logistics services. Bookings are matched dynamically to nearby verified Captains based on vehicle compatibility, payload capacity, proximity, and driver availability. ZyperGo reserves the right to reassign or cancel unfulfilled missions due to driver unavailability or force majeure events."
    },
    {
      num: 5,
      title: "Vehicle Categories & Permitted Payload Limits",
      desc: "Users must select the vehicle category commensurate with their cargo's actual weight and dimensions: 2-Wheeler / Bike (max 20 kg, bag dimensions), 3-Wheeler Auto (max 500 kg), 7ft/8ft Mini Truck / Tata Ace (max 750 kg - 1000 kg), and 14ft/17ft Commercial Trucks (up to 4000 kg). Overloading or misrepresenting cargo weight voids carrier insurance and warrants immediate trip termination."
    },
    {
      num: 6,
      title: "Prohibited, Hazardous & Illegal Goods",
      desc: "Users strictly agree NOT to transport: inflammable, explosive, radioactive, toxic, or hazardous chemicals; firearms, ammunition, or weapons; illegal narcotics or controlled substances; counterfeit goods; live animals without explicit regulatory permits; high-value currency, jewelry, or bearer bonds; or any material prohibited under central or state law. Senders bear full criminal and financial liability for prohibited cargo."
    },
    {
      num: 7,
      title: "Consignment Packaging & Safe Cargo Preparation",
      desc: "The sender is solely responsible for durable, weather-resistant, and tamper-evident packaging suitable for vehicular transit. Fragile items, liquids, glassware, and electronics must have adequate inner cushioning, bubble wrap, and explicit 'Fragile' markings. ZyperGo and its Captains are not liable for internal breakage resulting from improper sender packaging."
    },
    {
      num: 8,
      title: "Accuracy of Pickup & Delivery Coordinates",
      desc: "The sender must provide exact postal addresses, building/gate details, geo-coordinates, and active phone contacts for both sender and recipient. Delays or failed handovers caused by incorrect coordinates, locked premises, or unreachable phone numbers are subject to waiting charges or return-to-origin transit fares."
    },
    {
      num: 9,
      title: "4-Digit Secure OTP Verification & Handover",
      desc: "Zero-dispute delivery is enforced via cryptographic 4-digit One-Time Passwords (OTP). For pickup verification, the sender must disclose the OTP to the Captain only after goods are loaded. For delivery handover, the recipient must verify cargo receipt and share the destination OTP. Verification of the OTP serves as conclusive, non-repudiable Proof of Delivery (POD)."
    },
    {
      num: 10,
      title: "Helper & Labour Assistance (Load / Unload)",
      desc: "When labour/helper assistance is booked, helpers provide ground-floor and elevator loading/unloading assistance within safe physiological limits (maximum 35 kg per individual package). Helpers will not perform dismantling, masonry, scaffolding, or hazardous stairwell hoisting. Senders must supervise helper operations on site."
    },
    {
      num: 11,
      title: "Dynamic Pricing, Estimates & Fare Calculation",
      desc: "Fares displayed at booking represent algorithmic estimates computed from base fare, per-kilometer transit rate, travel duration, vehicle type, labour assistance, and real-time demand surge. Final billable amounts include official toll plaza fees, state entry taxes, permit charges, and parking fees incurred during the mission."
    },
    {
      num: 12,
      title: "Payment Terms, Invoicing & Cash on Delivery (COD)",
      desc: "Payments may be made via digital payment gateways (UPI, Credit/Debit cards, Net Banking, Mobile Wallets) or authorized Cash on Delivery (COD). In COD trips, the driver collects cash strictly upon consignment arrival. All platform invoices comply with applicable Goods and Services Tax (GST) laws."
    },
    {
      num: 13,
      title: "Cancellation Policy & Cancellation Fees",
      desc: "Customers may cancel a booking free of charge within 3 minutes of driver allocation. If cancelled after the driver has traveled towards the pickup site or arrived, a nominal Driver Mobilization Fee will be debited to compensate driver fuel and time expenditure."
    },
    {
      num: 14,
      title: "Driver Waiting Time & Demurrage Charges",
      desc: "A complimentary waiting period of 15 minutes is included at pickup and delivery stops. Beyond the complimentary window, vehicle demurrage / waiting charges accrue at standard per-minute rates until cargo loading/unloading concludes."
    },
    {
      num: 15,
      title: "Real-Time GPS Tracking & Background Location Consent",
      desc: "Customer location is accessed only in the foreground while using the app when explicitly requested via Locate Me. Delivery Captains/Drivers consent to foreground and background GPS location collection (including speed and heading) even when the app is closed or not in use, so live tracking and navigation remain active and shared with assigned Customers, Hubs, and ZyperGo Dispatch during active shifts and deliveries."
    },
    {
      num: 16,
      title: "Hub-and-Spoke Transit & Regional Warehouse Storage",
      desc: "For intercity or regional consignments, goods may be consolidated, sorted, and dispatched through ZyperGo Logistics Hubs. Goods stored awaiting recipient clearance beyond 48 hours will incur standard warehousing charges. Unclaimed goods after 15 days will be handled under applicable warehouse lien provisions."
    },
    {
      num: 17,
      title: "Transit Damage, Claims & Limitation of Liability",
      desc: "In the event of verified vehicular transit damage or loss attributable solely to driver negligence (excluding force majeure, acts of God, riots, or improper packaging), customer claims must be submitted with unboxing photographic proof within 24 hours of delivery. Maximum platform carrier liability is capped at ₹5,000 or declared invoice value (whichever is lower), unless optional full-value transit insurance was purchased at booking."
    },
    {
      num: 18,
      title: "Captain & Independent Contractor Status",
      desc: "Captains, drivers, fleet owners, and helpers operate as independent commercial contractors and are not direct employees, agents, or joint-venturers of ZyperGo. Captains maintain their own vehicular commercial insurance, fitness certificates, and pollution compliance."
    },
    {
      num: 19,
      title: "Code of Conduct, Mutual Respect & Zero Tolerance",
      desc: "ZyperGo enforces zero tolerance for verbal abuse, physical harassment, racial or gender discrimination, intimidation, intoxication, or extortion between customers, drivers, and helpers. Violations result in immediate permanent account termination and referral to law enforcement agencies."
    },
    {
      num: 20,
      title: "Dispute Resolution, Governing Law & Jurisdiction",
      desc: "These Terms are governed by and construed under the laws of the Republic of India. In the event of disputes, the parties shall first attempt amicable conciliation. Unresolved disputes shall be referred to arbitration in Hyderabad, Telangana under the Arbitration and Conciliation Act, 1996, and courts in Hyderabad retain exclusive territorial jurisdiction."
    }
  ];

  return (
    <div className="min-h-screen bg-slate-50 relative overflow-hidden font-sans">
      <Navbar />
      
      {/* Decorative background shapes */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden -z-10 pointer-events-none">
        <div className="absolute top-[-10%] right-[-5%] w-[45%] h-[45%] bg-amber-400/10 rounded-full blur-[120px]"></div>
        <div className="absolute top-[20%] left-[-10%] w-[35%] h-[35%] bg-blue-500/10 rounded-full blur-[100px]"></div>
      </div>

      <div className="pt-32 pb-24 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          
          {/* Header Section */}
          <div className="text-center mb-12">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-3xl bg-amber-100 text-amber-700 mb-5 shadow-sm border border-amber-200">
              <Scale size={32} />
            </div>
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold mb-3 border border-slate-200">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              <span>Official Legal Agreement</span>
            </div>
            <h1 className="text-3xl md:text-5xl font-black text-slate-900 mb-3 tracking-tight">
              Terms of Service
            </h1>
            <p className="text-slate-500 text-sm md:text-base font-medium max-w-xl mx-auto">
              Please read these 20 operational terms carefully before booking delivery services, dispatching cargo, or driving with ZyperGo.
            </p>
            <p className="text-xs font-bold text-slate-400 mt-2">Effective Date: November 2026 • Version 2.4</p>
          </div>

          {/* Quick Summary Pill */}
          <div className="mb-8 p-4 bg-amber-50/80 border border-amber-200/90 rounded-2xl flex items-start gap-3 shadow-xs">
            <ShieldCheck size={20} className="text-amber-700 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-900 leading-relaxed font-medium">
              <strong className="font-black">Summary Note:</strong> ZyperGo provides safe, on-demand parcel and commercial freight delivery backed by OTP verification, real-time satellite tracking, transparent pricing, and trained partner drivers.
            </p>
          </div>

          {/* 20 Terms Points Container */}
          <div className="space-y-4">
            {termsPoints.map((item) => (
              <div 
                key={item.num}
                className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/90 shadow-xs hover:border-amber-300 transition-colors"
              >
                <div className="flex items-start gap-4">
                  <div className="w-8 h-8 rounded-xl bg-slate-900 text-[#FFB703] flex items-center justify-center font-black text-xs shrink-0 shadow-xs mt-0.5">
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

          {/* Contact & Support Footer Box */}
          <div className="mt-12 p-6 bg-white rounded-3xl border border-slate-200 text-center shadow-xs">
            <h3 className="text-base font-black text-slate-900 mb-1">Questions Regarding Our Terms?</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto mb-4">
              Our legal and support compliance team is available 24/7 to answer questions regarding commercial contracts or consignment claims.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <a 
                href="mailto:support@zypergo.com" 
                className="px-5 py-2.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white font-bold text-xs transition-colors shadow-sm"
              >
                Email Legal Team: support@zypergo.com
              </a>
            </div>
          </div>

        </div>
      </div>

      <Footer />
    </div>
  );
}
