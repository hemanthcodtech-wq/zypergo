import React from 'react';
import { CheckCircle2, Truck, Building2, Navigation, PackageCheck, Clock } from 'lucide-react';

const STEPS = [
  { key: 'picked', label: 'Picked Up', icon: PackageCheck },
  { key: 'origin', label: 'Origin Hub', icon: Building2 },
  { key: 'transit', label: 'In Transit', icon: Truck },
  { key: 'dest', label: 'Dest Hub', icon: Building2 },
  { key: 'ofd', label: 'Out for Delivery', icon: Navigation },
  { key: 'delivered', label: 'Delivered', icon: CheckCircle2 }
];

function getStepIndex(status) {
  switch (status) {
    case 'Delivered':
      return 5;
    case 'Out for Delivery':
      return 4;
    case 'Destination Hub Received':
    case 'Relay Handoff Pending':
      return 3;
    case 'In Transit':
    case 'Partner Handover':
    case 'Sorted':
      return 2;
    case 'Source Hub Received':
    case 'Arrived at Origin Hub':
      return 1;
    case 'Picked Up':
      return 0;
    default:
      return -1;
  }
}

export default function ParcelTimeline({ status }) {
  const activeIdx = getStepIndex(status);

  return (
    <div className="bg-slate-50/80 border border-slate-200/80 rounded-xl px-3 py-3 overflow-x-auto">
      <div className="flex items-center justify-between min-w-[440px]">
        {STEPS.map((step, idx) => {
          const done = idx <= activeIdx;
          const isCurrent = idx === activeIdx;
          const Icon = step.icon;
          return (
            <React.Fragment key={step.key}>
              <div className="flex flex-col items-center gap-1 shrink-0 w-[68px]">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center border-2 transition-all ${
                    done
                      ? isCurrent
                        ? 'bg-[#006D77] border-[#006D77] text-white ring-4 ring-[#006D77]/15'
                        : 'bg-emerald-500 border-emerald-500 text-white'
                      : 'bg-white border-slate-300 text-slate-400'
                  }`}
                >
                  {done ? <Icon size={13} /> : <Clock size={12} />}
                </div>
                <span
                  className={`text-[9px] font-black text-center leading-tight ${
                    done ? (isCurrent ? 'text-[#006D77]' : 'text-emerald-700') : 'text-slate-400'
                  }`}
                >
                  {step.label}
                </span>
              </div>
              {idx < STEPS.length - 1 && (
                <div
                  className={`flex-1 h-1 rounded-full -mt-4 mx-0.5 ${
                    idx < activeIdx ? 'bg-emerald-500' : 'bg-slate-200'
                  }`}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}
