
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
  addDays, 
  eachDayOfInterval, 
  isBefore, 
  startOfToday,
  isWithinInterval
} from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface BookingCalendarProps {
  startDate: Date | null;
  endDate: Date | null;
  onChange: (start: Date | null, end: Date | null) => void;
  blockedDates?: Date[];
  availableDates?: Date[];
  className?: string;
}

const BookingCalendar: React.FC<BookingCalendarProps> = ({ startDate, endDate, onChange, blockedDates = [], availableDates, className }) => {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const today = startOfToday();

  const renderHeader = () => {
    return (
      <div className="flex items-center justify-between px-2 mb-4">
        <h3 className="text-sm font-black text-zinc-900 dark:text-white uppercase tracking-widest">
          {format(currentMonth, 'MMMM yyyy')}
        </h3>
        <div className="flex gap-1">
          <button 
            onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
            className="size-8 rounded-full flex items-center justify-center text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/5 transition-colors"
          >
            <ChevronLeft size={18} />
          </button>
          <button 
            onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
            className="size-8 rounded-full flex items-center justify-center text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/5 transition-colors"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
    );
  };

  const renderDays = () => {
    const days = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
    return (
      <div className="grid grid-cols-7 mb-2">
        {days.map((day, i) => (
          <div key={i} className="text-center text-[10px] font-black text-zinc-400 uppercase">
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

    const onDateClick = (day: Date) => {
      if (isBefore(day, today)) return;
      if (blockedDates.some(bd => isSameDay(bd, day))) return;
      if (availableDates && availableDates.length > 0 && !availableDates.some(ad => isSameDay(ad, day))) return;

      if (!startDate || (startDate && endDate)) {
        onChange(day, null);
      } else if (startDate && !endDate) {
        if (isBefore(day, startDate)) {
          onChange(day, null);
        } else {
          onChange(startDate, day);
        }
      }
    };

    return (
      <div className="grid grid-cols-7 gap-y-1">
        {calendarDays.map((day, i) => {
          const isSelected = (startDate && isSameDay(day, startDate)) || (endDate && isSameDay(day, endDate));
          const isInRange = startDate && endDate && isWithinInterval(day, { start: startDate, end: endDate });
          const isToday = isSameDay(day, today);
          const isPast = isBefore(day, today);
          
          let isBlocked = blockedDates.some(bd => isSameDay(bd, day));
          if (availableDates && availableDates.length > 0) {
              if (!availableDates.some(ad => isSameDay(ad, day))) {
                  isBlocked = true;
              }
          }
          
          const isCurrentMonth = isSameMonth(day, monthStart);

          return (
            <div
              key={i}
              onClick={() => onDateClick(day)}
              className={`
                relative h-10 flex items-center justify-center cursor-pointer text-xs font-bold transition-all
                ${!isCurrentMonth ? 'text-zinc-300 dark:text-zinc-700' : ''}
                ${isPast || isBlocked ? 'text-zinc-300 dark:text-zinc-800 cursor-not-allowed text-zinc-400' : 'text-zinc-900 dark:text-white'}
                ${isSelected ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white rounded-full border border-zinc-200 dark:border-white shadow-md z-10 scale-105' : ''}
                ${isInRange ? 'bg-zinc-100 dark:bg-white/5' : ''}
                ${isToday && !isSelected ? 'border border-zinc-900/10 dark:border-white/10 rounded-full' : ''}
              `}
            >
              {format(day, 'd')}
              {isBlocked && (
                <div className="absolute bottom-1 size-1 bg-zinc-400 rounded-full"></div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className={className || "bg-white dark:bg-zinc-900/50 border border-zinc-100 dark:border-white/5 rounded-3xl p-4 shadow-sm"}>
      {renderHeader()}
      {renderDays()}
      {renderCells()}
    </div>
  );
};

export default BookingCalendar;
