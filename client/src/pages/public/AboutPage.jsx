import React, { useState, useEffect } from 'react';
import { ArrowRight, History, TrendingUp, MonitorSmartphone, Eye, Network } from 'lucide-react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import api from '../../api';

const DEFAULT_LEADERS = [
  { name: 'Sarah Jenkins', title: 'CHIEF EXECUTIVE OFFICER', photoUrl: '/images/team_portrait.png' },
  { name: 'David Chen', title: 'CHIEF TECHNOLOGY OFFICER', photoUrl: '/images/team_portrait.png' },
  { name: 'Elena Rodriguez', title: 'CHIEF OPERATIONS OFFICER', photoUrl: '/images/team_portrait.png' },
  { name: 'Marcus Thorne', title: 'VP OF FLEET OPERATIONS', photoUrl: '/images/team_portrait.png' }
];

const fadeUp = {
  hidden: { opacity: 0, y: 40 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.7, ease: "easeOut" } }
};

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.15 }
  }
};

export default function AboutPage() {
  const [leaders, setLeaders] = useState(DEFAULT_LEADERS);

  useEffect(() => {
    api.get('/team')
      .then(res => {
        if (res.data?.success && Array.isArray(res.data.data) && res.data.data.length > 0) {
          setLeaders(res.data.data);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <div className="w-full bg-[#f8f9fa] font-sans pb-16 md:pb-24 overflow-hidden">
      {/* Hero Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 md:pt-28 pb-12 md:pb-16">
        <motion.div 
          initial="hidden" animate="visible" variants={staggerContainer}
          className="flex flex-col lg:flex-row gap-10 lg:gap-14 items-center"
        >
          
          <div className="lg:w-1/2">
            <motion.h1 variants={fadeUp} className="text-3xl sm:text-4xl lg:text-[44px] font-bold text-[#0f172a] leading-tight mb-5 tracking-tight">
              Building the <span className="text-[#006D77]">Logistics Backbone</span> of Tomorrow
            </motion.h1>
            <motion.p variants={fadeUp} className="text-base md:text-lg text-slate-500 mb-7 leading-relaxed max-w-lg font-medium">
              Our mission is to provide a seamless, tech-enabled logistics backbone for businesses and individuals. We combine industrial reliability with cutting-edge technology to move what matters most.
            </motion.p>
            <Link to="/features">
              <motion.button variants={fadeUp} className="bg-[#006D77] hover:bg-[#00585f] text-white px-6 py-3 rounded-lg text-sm font-bold transition-all hover:scale-105 inline-flex items-center gap-2.5 shadow-md cursor-pointer">
                Explore Our Services <ArrowRight size={16} strokeWidth={2.5} />
              </motion.button>
            </Link>
          </div>
          
          <motion.div variants={fadeUp} className="lg:w-1/2 relative w-full pb-6 md:pb-0">
            <div className="rounded-2xl overflow-hidden shadow-lg border border-slate-200 group">
              <img src="/images/about_hero.png" alt="Logistics Hub" className="w-full h-auto object-cover aspect-[4/3] transform transition-transform duration-1000 group-hover:scale-105" />
            </div>
            
            {/* Floating Stats Card */}
            <motion.div 
              initial={{ opacity: 0, x: -30 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.6, type: "spring", stiffness: 100 }}
              className="absolute bottom-0 left-3 md:-bottom-6 md:-left-6 bg-white p-3.5 md:p-4 rounded-xl shadow-lg border border-slate-100 flex items-center gap-3 pr-6"
            >
              <div className="w-10 h-10 bg-sky-50 rounded-lg flex items-center justify-center text-sky-600 shrink-0">
                <Network size={20} strokeWidth={2.5} />
              </div>
              <div>
                <p className="text-xs md:text-sm font-semibold text-slate-900 leading-tight mb-0.5">Global Network</p>
                <p className="text-[11px] font-normal text-slate-500 leading-none">Active nodes: 1,492</p>
              </div>
            </motion.div>
          </motion.div>
          
        </motion.div>
      </div>

      {/* Our Story Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-14">
        <motion.div initial="hidden" whileInView="visible" viewport={{ once: true, margin: "-50px" }} variants={fadeUp}>
          <h2 className="text-2xl md:text-3xl font-bold text-slate-900 mb-2 tracking-tight">Our Story</h2>
          <p className="text-sm md:text-base font-medium text-slate-500 mb-8">From a localized dispatch center to a global tech-logistics network.</p>
        </motion.div>
        
        <motion.div 
          initial="hidden" whileInView="visible" viewport={{ once: true, margin: "-50px" }} variants={staggerContainer}
          className="grid grid-cols-1 md:grid-cols-3 gap-5"
        >
          {/* Card 1: The Foundation */}
          <motion.div variants={fadeUp} whileHover={{ y: -4 }} className="md:col-span-2 bg-white p-6 md:p-8 rounded-2xl border border-slate-200 relative shadow-sm hover:shadow-md transition-all">
            <div className="flex justify-between items-start mb-6 md:mb-10">
              <div className="text-[#003B46] bg-slate-50 border border-slate-100 p-2.5 rounded-xl"><History size={20} strokeWidth={2.5} /></div>
              <div className="px-3 py-1 bg-slate-50 border border-slate-200 text-[10px] font-semibold rounded-lg text-slate-600 uppercase tracking-widest">Est. 2018</div>
            </div>
            <h3 className="text-lg md:text-xl font-bold text-slate-900 mb-2.5">The Foundation</h3>
            <p className="text-sm md:text-base text-slate-600 leading-relaxed max-w-2xl font-normal">
              ZYPERGO began with a simple premise: logistics was broken, opaque, and disconnected. We started by building a central control tower software for our own local fleet, focusing entirely on data transparency and operational efficiency.
            </p>
          </motion.div>
          
          {/* Card 2: Rapid Scaling */}
          <motion.div variants={fadeUp} whileHover={{ y: -4 }} className="bg-white p-6 md:p-8 rounded-2xl border border-slate-200 flex flex-col justify-between shadow-sm hover:shadow-md transition-all">
            <div className="text-white bg-[#006D77] p-2.5 rounded-xl w-fit mb-6"><TrendingUp size={20} strokeWidth={2.5} /></div>
            <div>
              <h3 className="text-lg md:text-xl font-bold text-slate-900 mb-2">Rapid Scaling</h3>
              <p className="text-sm text-slate-500 leading-relaxed font-normal">
                By 2021, our proprietary routing algorithms reduced delivery times by 34%, prompting a nationwide expansion.
              </p>
            </div>
          </motion.div>
          
          {/* Card 3: Tech Integration */}
          <motion.div variants={fadeUp} whileHover={{ y: -4 }} className="bg-white p-6 md:p-8 rounded-2xl border border-slate-200 flex flex-col justify-between shadow-sm hover:shadow-md transition-all">
            <div className="text-white bg-[#FFB703] p-2.5 rounded-xl w-fit mb-6"><MonitorSmartphone size={20} strokeWidth={2.5} /></div>
            <div>
              <h3 className="text-lg md:text-xl font-bold text-slate-900 mb-2">Tech Integration</h3>
              <p className="text-sm text-slate-500 leading-relaxed font-normal">
                We don't just use software; we build it. Automation is at the core of every hub.
              </p>
            </div>
          </motion.div>
          
          {/* Card 4: Image */}
          <motion.div variants={fadeUp} className="md:col-span-2 rounded-2xl border border-slate-200 overflow-hidden relative shadow-sm h-52 md:h-60 group">
            <img src="/images/about_server.png" alt="Server Room" className="absolute inset-0 w-full h-full object-cover transform transition-transform duration-700 group-hover:scale-105" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent"></div>
            <p className="absolute bottom-5 left-6 text-white text-xs md:text-sm font-black tracking-widest uppercase">Data-Driven Operations</p>
          </motion.div>
        </motion.div>
      </div>

      {/* Our Vision Section */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16">
        <motion.div 
          initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp}
          className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-10 md:p-12 text-center shadow-lg relative overflow-hidden"
        >
          <div className="absolute inset-0 bg-[#f1f5f9] opacity-40 pointer-events-none"></div>
          
          <div className="relative z-10">
            <div className="mx-auto w-12 h-12 md:w-14 md:h-14 bg-[#e0f2fe] rounded-xl flex items-center justify-center text-[#0284c7] mb-5 shadow-xs">
              <Eye size={24} strokeWidth={2.5} />
            </div>
            <h2 className="text-2xl md:text-3xl font-bold text-slate-900 mb-3 tracking-tight">Our Vision</h2>
            <p className="text-sm md:text-base text-slate-600 leading-relaxed max-w-2xl mx-auto mb-8 md:mb-10 font-medium">
              To eliminate supply chain friction globally through predictive technology and uncompromising execution. We envision a world where logistics operates like a utility—invisible, reliable, and always on.
            </p>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-8 pt-6 md:pt-8 border-t border-slate-200">
              <div>
                <p className="text-2xl sm:text-3xl md:text-4xl font-black text-[#006D77] mb-1 tracking-tight">99.9%</p>
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Uptime</p>
              </div>
              <div>
                <p className="text-2xl sm:text-3xl md:text-4xl font-black text-[#006D77] mb-1 tracking-tight">&lt;2h</p>
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Hub Processing</p>
              </div>
              <div>
                <p className="text-2xl sm:text-3xl md:text-4xl font-black text-[#006D77] mb-1 tracking-tight">0</p>
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Carbon Goal</p>
              </div>
              <div>
                <p className="text-2xl sm:text-3xl md:text-4xl font-black text-[#006D77] mb-1 tracking-tight">24/7</p>
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Visibility</p>
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Leadership Team Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-14">
        <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="mb-8">
          <h2 className="text-2xl md:text-3xl font-bold text-slate-900 mb-2 tracking-tight">Leadership Team</h2>
          <p className="text-sm md:text-base font-medium text-slate-500">The minds engineering our logistics network.</p>
        </motion.div>
        
        <motion.div 
          initial="hidden" whileInView="visible" viewport={{ once: true }} variants={staggerContainer}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 md:gap-6"
        >
          {leaders.map((leader, i) => (
            <motion.div key={leader._id || i} variants={fadeUp} whileHover={{ y: -6 }} className="group">
              <div className="aspect-[3/4] bg-slate-200 rounded-2xl border border-slate-200 overflow-hidden mb-3.5 shadow-md group-hover:shadow-xl transition-all duration-300">
                <img
                  src={leader.photoUrl || '/images/team_portrait.png'}
                  alt={leader.name}
                  className="w-full h-full object-cover grayscale group-hover:grayscale-0 transform transition-all duration-700 group-hover:scale-105"
                />
              </div>
              <h3 className="text-base md:text-lg font-bold text-slate-900 mb-0.5">{leader.name}</h3>
              <p className="text-[10px] font-bold text-[#006D77] uppercase tracking-widest">{leader.title}</p>
            </motion.div>
          ))}
        </motion.div>
      </div>

    </div>
  );
}
