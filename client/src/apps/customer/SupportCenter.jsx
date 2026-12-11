import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ChevronDown, Mail } from 'lucide-react';
import api from '../../api';

const DEFAULT_FAQS = [
  {
    question: 'How to book a parcel?',
    answer:
      'Go to the Home screen, enter your Pickup and Drop locations, enter parcel weight & type, choose a suitable delivery vehicle, and tap Proceed to confirm your booking.'
  },
  {
    question: 'How to track my order?',
    answer:
      'Open "My Bookings" from your Profile or tap Track on an active order to view live GPS tracking for local deliveries or step-by-step shipment milestones for outstation Hub Relay orders.'
  },
  {
    question: 'What is cash on delivery?',
    answer:
      'With To-Pay (COD), the receiver pays the delivery charges at the time of delivery. For outstation Hub Relay orders, pickup charges are paid by the sender and the remaining amount can be paid by the receiver on delivery.'
  },
  {
    question: 'How are delivery charges calculated?',
    answer:
      'Delivery charges are calculated based on the distance (km) between pickup and drop locations, parcel weight, selected vehicle type, and any optional add-ons such as Fragile Handling or Secure Packaging.'
  }
];

export default function SupportCenter() {
  const navigate = useNavigate();
  const [faqs, setFaqs] = useState(DEFAULT_FAQS);
  const [openIndex, setOpenIndex] = useState(null);

  useEffect(() => {
    api.get('/support/faqs')
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.data)) {
          setFaqs(res.data.data);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <div className="flex flex-col bg-slate-50 min-h-full animate-in fade-in zoom-in-95 duration-300 relative pb-24">
      
      {/* Header */}
      <div className="bg-white px-4 py-5 flex items-center gap-4 sticky top-0 z-20 shadow-sm border-b border-slate-100">
        <button onClick={() => navigate(-1)} className="text-slate-700 hover:scale-110 transition-transform active:scale-95">
           <ArrowLeft size={24} />
        </button>
        <h1 className="text-xl font-black text-slate-900 mx-auto pr-8">Support &amp; Help</h1>
      </div>

      <div className="w-full max-w-md md:max-w-4xl mx-auto p-4 space-y-6">
        
        {/* Popular Queries */}
        <div>
          <h2 className="text-sm font-black text-slate-900 mb-4 ml-2">Popular Queries</h2>
          <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
            {faqs.map((faq, index) => {
              const isOpen = openIndex === index;
              return (
                <div key={faq._id || index} className="border-b border-slate-100 last:border-0">
                  <button 
                    type="button"
                    onClick={() => setOpenIndex(isOpen ? null : index)}
                    className="w-full p-4 flex items-center justify-between hover:bg-slate-50 transition-colors active:scale-[0.99] cursor-pointer"
                  >
                    <span className="text-sm font-bold text-slate-700 text-left pr-4">{faq.question}</span>
                    <ChevronDown
                      size={18}
                      className={`text-slate-400 shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180 text-[#006D77]' : ''}`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 pt-0 text-xs font-medium text-slate-600 leading-relaxed bg-slate-50/60">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
            {faqs.length === 0 && (
              <div className="p-6 text-center text-xs font-medium text-slate-400">
                No popular queries available right now. Email us below for help.
              </div>
            )}
          </div>
        </div>

        {/* Contact Options - Email Only */}
        <div className="space-y-3">
          <a
            href="mailto:zypergo2026@gmail.com?subject=ZyperGo%20Customer%20Support"
            className="w-full bg-white rounded-3xl p-5 border border-slate-100 shadow-sm flex items-center justify-between gap-4 hover:bg-teal-50/40 active:scale-[0.98] transition-all"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-11 h-11 bg-teal-50 rounded-2xl flex items-center justify-center shrink-0">
                <Mail size={20} className="text-[#006D77]" />
              </div>
              <div className="text-left min-w-0">
                <h3 className="font-bold text-slate-900 text-sm">Email Support</h3>
                <p className="text-xs font-bold text-[#006D77] truncate">zypergo2026@gmail.com</p>
              </div>
            </div>
            <span className="text-[11px] font-black uppercase bg-[#006D77] text-white px-3.5 py-2 rounded-xl shrink-0">
              Mail Us
            </span>
          </a>
        </div>

      </div>
    </div>
  );
}
