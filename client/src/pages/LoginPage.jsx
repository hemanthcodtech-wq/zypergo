import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { User, Package, Truck, Handshake, ArrowRight, Compass } from 'lucide-react';
import { Link } from 'react-router-dom';

const roles = [
  {
    id: 'customer',
    title: 'Customer',
    description: 'Book, track, and manage your shipments',
    icon: <User strokeWidth={1.5} />,
    color: 'from-[#006D77] to-[#83C5BE]',
    bgIcon: 'text-[#006D77]/5',
    shadow: 'shadow-[0_10px_40px_-10px_rgba(0,109,119,0.3)]'
  },
  {
    id: 'hub',
    title: 'Hub Manager',
    description: 'Oversee operations and package sorting',
    icon: <Package strokeWidth={1.5} />,
    color: 'from-[#E29578] to-[#FFDDD2]',
    bgIcon: 'text-[#E29578]/5',
    shadow: 'shadow-[0_10px_40px_-10px_rgba(226,149,120,0.3)]'
  },
  {
    id: 'rider',
    title: 'Rider',
    description: 'Manage your pickup and delivery tasks',
    icon: <Truck strokeWidth={1.5} />,
    color: 'from-[#FFB703] to-[#FFD166]',
    bgIcon: 'text-[#FFB703]/5',
    shadow: 'shadow-[0_10px_40px_-10px_rgba(255,183,3,0.3)]'
  }
];

export default function LoginPage() {
  const [hoveredCard, setHoveredCard] = useState(null);

  const handleRoleSelect = (roleId) => {
    sessionStorage.setItem('zypergo_portal', roleId);
    window.location.href = `/${roleId}`;
  };

  return (
    <div className="min-h-[calc(100vh-80px)] bg-[#F8F9FA] flex flex-col items-center justify-center font-sans overflow-hidden relative selection:bg-[#006D77] selection:text-white pt-24 pb-24 md:py-12">
      
      {/* Dynamic Background Elements */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-teal-100/40 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/3" />
        <div className="absolute bottom-0 left-0 w-[800px] h-[800px] bg-blue-100/40 rounded-full blur-[120px] translate-y-1/3 -translate-x-1/4" />
      </div>

      <div className="relative z-10 w-full max-w-5xl px-4 flex flex-col items-center">
        
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="text-center mb-6 md:mb-10"
        >
          <div className="inline-flex items-center justify-center px-3.5 py-1.5 bg-white rounded-full shadow-xs border border-slate-100 mb-3 md:mb-4">
            <Compass className="text-[#006D77] mr-1.5" size={16} />
            <span className="text-slate-700 font-bold tracking-widest uppercase text-xs">Select Portal</span>
          </div>
          <h1 className="text-2xl md:text-4xl font-black text-slate-900 mb-2 tracking-tight">
            Choose Your Workspace
          </h1>
          <p className="text-slate-500 text-sm md:text-base max-w-xl mx-auto font-medium">
            Choose your role below to access your dedicated workspace.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6 w-full max-w-5xl perspective-1000">
          {roles.map((role, index) => (
            <motion.div
              key={role.id}
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: index * 0.1, type: "spring", bounce: 0.2 }}
              onHoverStart={() => setHoveredCard(role.id)}
              onHoverEnd={() => setHoveredCard(null)}
              onClick={() => handleRoleSelect(role.id)}
              className="relative group cursor-pointer min-h-[168px] md:h-[245px] rounded-2xl preserve-3d"
            >
              {/* Card Container */}
              <motion.div 
                className="md:absolute md:inset-0 h-full bg-white rounded-2xl border border-slate-200/80 overflow-hidden flex flex-col justify-between p-5 md:p-6"
                animate={{
                  y: hoveredCard === role.id ? -8 : 0,
                  boxShadow: hoveredCard === role.id 
                    ? "0 20px 40px -12px rgba(0,0,0,0.1), 0 0 0 1px rgba(0,109,119,0.1)" 
                    : "0 2px 6px -1px rgba(0,0,0,0.05)"
                }}
                transition={{ type: "spring", stiffness: 400, damping: 25 }}
              >
                {/* Decorative Background Pattern */}
                <div className={`absolute -right-8 -bottom-8 w-40 h-40 md:w-48 md:h-48 ${role.bgIcon} opacity-35 transform transition-transform duration-700 group-hover:scale-110 group-hover:-rotate-12`}>
                  {React.cloneElement(role.icon, { size: 170 })}
                </div>

                <div className="relative z-10">
                  <div className={`w-11 h-11 md:w-12 md:h-12 rounded-xl bg-gradient-to-br ${role.color} flex items-center justify-center text-white mb-3 md:mb-4 ${role.shadow} transform transition-transform duration-500 group-hover:scale-110`}>
                    {React.cloneElement(role.icon, { size: 22 })}
                  </div>
                  
                  <h3 className="text-lg md:text-xl font-bold text-slate-800 mb-1 transition-colors">
                    {role.title}
                  </h3>
                  
                  <p className="text-slate-500 text-xs md:text-sm leading-relaxed font-medium">
                    {role.description}
                  </p>
                </div>

                <div className="relative z-10 flex items-center justify-between mt-4 pt-3 border-t border-slate-100">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider group-hover:text-[#006D77] transition-colors">Log In</span>
                  <motion.div 
                    className="w-8 h-8 md:w-9 md:h-9 rounded-full bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-400"
                    animate={{ 
                      x: hoveredCard === role.id ? 5 : 0,
                      backgroundColor: hoveredCard === role.id ? '#006D77' : '#F8F9FA',
                      color: hoveredCard === role.id ? '#FFFFFF' : '#94A3B8',
                      borderColor: hoveredCard === role.id ? '#006D77' : '#F1F5F9'
                    }}
                  >
                    <ArrowRight size={18} />
                  </motion.div>
                </div>
              </motion.div>
            </motion.div>
          ))}
        </div>

        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8, duration: 1 }}
          className="mt-16 text-center"
        >
          <p className="text-slate-500 font-medium">
            New to ZyperGo? <Link to="/signup" className="text-[#006D77] hover:text-[#00585f] font-bold ml-2 transition-colors relative after:content-[''] after:absolute after:-bottom-1 after:left-0 after:w-full after:h-0.5 after:bg-[#006D77] after:origin-right after:scale-x-0 hover:after:scale-x-100 hover:after:origin-left after:transition-transform after:duration-300">Create an account</Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
