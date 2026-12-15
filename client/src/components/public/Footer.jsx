import React from 'react';
import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="bg-slate-900 text-slate-300 py-12 px-8">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8">
        <div>
          <Link to="/" className="inline-block mb-4">
            <img 
              src="/images/logo.png" 
              alt="ZyperGo" 
              className="h-12 sm:h-14 w-auto object-contain brightness-0 invert opacity-95 hover:opacity-100 transition-opacity" 
            />
          </Link>
          <p className="text-sm text-slate-400 mb-4 leading-relaxed">
            Delivering excellence locally and across states. Fast, reliable, and transparent logistics.
          </p>
        </div>
        <div>
          <h4 className="font-bold text-white mb-4">Company</h4>
          <ul className="space-y-2 text-sm">
            <li><Link to="/about" className="hover:text-primary transition-colors">About Us</Link></li>
            <li><Link to="/features" className="hover:text-primary transition-colors">Features</Link></li>
            <li><Link to="/contact" className="hover:text-primary transition-colors">Contact</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="font-bold text-white mb-4">Services</h4>
          <ul className="space-y-2 text-sm">
            <li><Link to="/intracity-delivery" className="hover:text-primary transition-colors">Local Delivery</Link></li>
            <li><Link to="/intercity-delivery" className="hover:text-primary transition-colors">Intercity Freight</Link></li>
            <li><Link to="/business" className="hover:text-primary transition-colors">Enterprise Solutions</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="font-bold text-white mb-4">Legal</h4>
          <ul className="space-y-2 text-sm">
            <li><Link to="/privacy" className="hover:text-primary transition-colors">Privacy Policy</Link></li>
            <li><Link to="/terms" className="hover:text-primary transition-colors">Terms of Service</Link></li>
            <li><Link to="/refund" className="hover:text-primary transition-colors">Refund Policy</Link></li>
          </ul>
        </div>
      </div>
      <div className="max-w-7xl mx-auto mt-12 pt-8 border-t border-slate-800 text-sm text-center text-slate-500">
        &copy; {new Date().getFullYear()} ZYPERGO Logistics. All rights reserved.
      </div>
    </footer>
  );
}
