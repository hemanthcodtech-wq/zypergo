import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ChevronRight, Mail } from 'lucide-react';

export default function SupportCenter() {
  const navigate = useNavigate();

  const faqs = [
    "How to book a parcel?",
    "How to track my order?",
    "What is cash on delivery?",
    "How are delivery charges calculated?"
  ];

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
            {faqs.map((faq, index) => (
              <button 
                key={index} 
                className="w-full p-4 flex items-center justify-between border-b border-slate-50 last:border-0 hover:bg-slate-50 transition-colors active:scale-[0.99]"
              >
                <span className="text-sm font-bold text-slate-700 text-left pr-4">{faq}</span>
                <ChevronRight size={18} className="text-slate-400 shrink-0" />
              </button>
            ))}
          </div>
        </div>

        {/* Contact Options */}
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
