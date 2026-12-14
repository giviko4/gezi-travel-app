
import React, { useState } from 'react';
import { 
  format, 
  addMonths, 
  subMonths, 
  startOfMonth, 
  endOfMonth, 
  startOfWeek, 
  endOfWeek, 
  isSameMonth, 
  isSameDay, 
  eachDayOfInterval, 
  isBefore, 
  startOfToday 
} from 'date-fns';
import { ChevronLeft, ChevronRight, CheckCircle2, XCircle } from 'lucide-react';

interface AvailabilitySelectorProps {
  availableDates: string[]; // ['yyyy-MM-dd', ...]
  onToggleDate: (dateStr: string) => void;
  className?: string;
  title?: string;
  description?: string;
}

const AvailabilitySelector: React.FC<AvailabilitySelectorProps> = ({ 
  availableDates = [], 
  onToggleDate, 
  className,
  title = "Set Your Hosting Schedule",
  description = "Tap to open specific dates for booking"
}) => {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const today = startOfToday();

  const renderHeader = () => {
    return (
      <div className="flex items-center justify-between px-2 mb-8 select-none">
        <button 
          onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
          className="p-1.5 text-zinc-500 hover:text-white active:scale-95 transition-all outline-none"
        >
          <ChevronLeft size={20} />
        </button>
        <h3 className="text-base font-bold text-white tracking-tight">
          {format(currentMonth, 'MMMM yyyy')}
        </h3>
        <button 
          onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
          className="p-1.5 text-zinc-500 hover:text-white active:scale-95 transition-all outline-none"
        >
          <ChevronRight size={20} />
        </button>
      </div>
    );
  };

  const renderDays = () => {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return (
      <div className="grid grid-cols-7 mb-4">
        {days.map((day, i) => (
          <div key={i} className="text-center text-[10px] font-black text-zinc-600 uppercase tracking-widest">
            {day}
          </div>
        ))}
      </div>
    );
  };

  const renderCells = () => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(monthStart);
    const startDateRange = startOfWeek(monthStart);
    const endDateRange = endOfWeek(monthEnd);

    const calendarDays = eachDayOfInterval({
      start: startDateRange,
      end: endDateRange,
    });

    return (
      <div className="grid grid-cols-7 gap-y-3">
        {calendarDays.map((day, i) => {
          const dateStr = format(day, 'yyyy-MM-dd');
          const isSelected = availableDates.includes(dateStr);
          const isPast = isBefore(day, today);
          const isCurrentMonth = isSameMonth(day, monthStart);

          return (
            <div key={i} className="flex flex-col items-center">
              <button
                disabled={isPast || !isCurrentMonth}
                onClick={() => onToggleDate(dateStr)}
                className={`
                  relative size-10 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-200
                  ${!isCurrentMonth ? 'opacity-0 pointer-events-none' : ''}
                  ${isPast ? 'text-zinc-800 cursor-not-allowed bg-transparent' : isSelected ? 'bg-white text-zinc-950 scale-100 shadow-lg shadow-white/10' : 'bg-transparent text-zinc-400 hover:text-white'}
                `}
              >
                {format(day, 'd')}
              </button>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className={className || "space-y-6"}>
      {(title || description) && (
        <div className="space-y-2">
          {title && <h2 className="text-3xl font-light tracking-tight leading-tight text-white">{title}</h2>}
          {description && <p className="text-xs text-zinc-500 font-medium">{description}</p>}
        </div>
      )}

      <div className="bg-transparent p-0">
        {renderHeader()}
        {renderDays()}
        {renderCells()}
      </div>
    </div>
  );
};

export default AvailabilitySelector;
