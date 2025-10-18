
import React, { useState, useMemo } from 'react';
import type { CycleData, SymptomLog, DayData } from '../types';
import { generateCalendarDays } from '../services/cycleService';

interface CalendarViewProps {
  cycleData: CycleData;
  symptoms: SymptomLog;
}

const CalendarView: React.FC<CalendarViewProps> = ({ cycleData, symptoms }) => {
  const [currentDate, setCurrentDate] = useState(new Date());

  const days = useMemo(() => {
    return generateCalendarDays(
      currentDate.getFullYear(),
      currentDate.getMonth(),
      cycleData,
      symptoms
    );
  }, [currentDate, cycleData, symptoms]);

  const changeMonth = (offset: number) => {
    setCurrentDate(prev => {
      const newDate = new Date(prev);
      newDate.setMonth(newDate.getMonth() + offset);
      return newDate;
    });
  };

  const getDayClass = (day: DayData) => {
    let classes = 'relative flex flex-col items-center justify-center h-12 w-12 sm:h-14 sm:w-14 rounded-full transition-colors duration-200';
    if (!day.isCurrentMonth) {
      classes += ' text-gray-300';
    } else {
        classes += ' text-gray-700';
    }

    if (day.isFertile) classes += ' bg-green-100';
    if (day.isOvulation) classes += ' bg-blue-200';
    if (day.isPeriod) classes += ' bg-pink-200';
    if (day.isToday) classes += ' ring-2 ring-pink-500 font-bold';
    
    return classes;
  };

  const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <div className="p-2 sm:p-4">
      <div className="flex items-center justify-between mb-4">
        <button onClick={() => changeMonth(-1)} className="p-2 rounded-full hover:bg-gray-100">&lt;</button>
        <h2 className="text-xl font-bold text-gray-800">
          {currentDate.toLocaleString('default', { month: 'long', year: 'numeric' })}
        </h2>
        <button onClick={() => changeMonth(1)} className="p-2 rounded-full hover:bg-gray-100">&gt;</button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-sm text-gray-500 mb-2">
        {weekDays.map(day => <div key={day}>{day}</div>)}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {days.map((day, index) => (
          <div key={index} className={getDayClass(day)}>
            <span>{day.date.getDate()}</span>
            {day.symptoms.length > 0 && <div className="absolute bottom-1 h-1 w-1 rounded-full bg-purple-500"></div>}
          </div>
        ))}
      </div>
      
      <div className="mt-6 space-y-2 text-sm">
        <div className="flex items-center"><div className="w-4 h-4 rounded-full bg-pink-200 mr-2"></div><span>Period</span></div>
        <div className="flex items-center"><div className="w-4 h-4 rounded-full bg-green-100 mr-2"></div><span>Fertile Window</span></div>
        <div className="flex items-center"><div className="w-4 h-4 rounded-full bg-blue-200 mr-2"></div><span>Ovulation</span></div>
      </div>
    </div>
  );
};

export default CalendarView;
