
import React, { useState, useMemo, useEffect } from 'react';
import type { CycleData, SymptomLog, MoodLog, Mood } from './types';
import { getCurrentPhase } from './services/cycleService';
import CalendarView from './components/CalendarView';
import SymptomTracker from './components/SymptomTracker';
import NutritionAdvisor from './components/NutritionAdvisor';
import ProductAdvisor from './components/ProductAdvisor';
import VoiceAssistant from './components/VoiceAssistant';

type ActiveView = 'calendar' | 'symptoms' | 'nutrition' | 'products';

// --- Icon Components ---
const CalendarIcon = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
);
const SymptomsIcon = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
);
const NutritionIcon = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-12v4m-2-2h4m6 10v4m-2-2h4M17 3l-4.5 5.5L17 12m-6-9l4.5 5.5L6 12" /></svg>
);
const ProductIcon = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" /></svg>
);
const SettingsIcon = ({ className }: { className?: string }) => (
    <svg className={className} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
);

const NumberStepper = ({ label, value, onValueChange, min, max, unit }: { label: string, value: number, onValueChange: (newValue: number) => void, min: number, max: number, unit: string }) => {
    const increment = () => onValueChange(Math.min(max, value + 1));
    const decrement = () => onValueChange(Math.max(min, value - 1));
  
    return (
      <div>
        <label className="block text-sm font-medium text-gray-700 text-center">{label}</label>
        <div className="mt-2 flex items-center justify-center space-x-4">
          <button
            onClick={decrement}
            disabled={value <= min}
            className="w-10 h-10 rounded-full bg-pink-100 text-pink-700 text-2xl font-bold flex items-center justify-center hover:bg-pink-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            aria-label={`Decrease ${label.toLowerCase()}`}
          >
            -
          </button>
          <div className="text-center">
              <span className="text-4xl font-semibold text-pink-600 w-20 text-center tabular-nums">{value}</span>
              <span className="text-sm text-gray-500 ml-1">{unit}</span>
          </div>
          <button
            onClick={increment}
            disabled={value >= max}
            className="w-10 h-10 rounded-full bg-pink-100 text-pink-700 text-2xl font-bold flex items-center justify-center hover:bg-pink-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            aria-label={`Increase ${label.toLowerCase()}`}
          >
            +
          </button>
        </div>
      </div>
    );
  };
  
const DateInputGroup = ({ value, onChange, idPrefix }: { value: { day: number, month: number, year: number }, onChange: (newValue: { day: number, month: number, year: number }) => void, idPrefix: string }) => {
    useEffect(() => {
        const maxDayInMonth = new Date(value.year, value.month, 0).getDate();
        if (value.day > maxDayInMonth) {
            onChange({ ...value, day: maxDayInMonth });
        }
    }, [value.year, value.month, value.day, onChange]);

    const handleInputChange = (part: 'day' | 'month' | 'year', inputValue: string) => {
        const numValue = parseInt(inputValue, 10);
        if (!isNaN(numValue) && numValue > 0) {
             onChange({ ...value, [part]: numValue });
        }
    };

    const maxDay = new Date(value.year, value.month, 0).getDate();
    const currentYear = new Date().getFullYear();

    return (
        <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">First Day of Last Period</label>
            <div className="grid grid-cols-3 gap-3">
                <div>
                    <label htmlFor={`${idPrefix}Day`} className="block text-xs font-medium text-gray-500">Day</label>
                    <input
                        type="number"
                        id={`${idPrefix}Day`}
                        name="day"
                        value={value.day}
                        onChange={(e) => handleInputChange('day', e.target.value)}
                        min="1"
                        max={maxDay}
                        placeholder="DD"
                        className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-pink-500 focus:border-pink-500 text-gray-800 placeholder-gray-500"
                        aria-label="Day of last period"
                    />
                </div>
                <div>
                    <label htmlFor={`${idPrefix}Month`} className="block text-xs font-medium text-gray-500">Month</label>
                    <input
                        type="number"
                        id={`${idPrefix}Month`}
                        name="month"
                        value={value.month}
                        onChange={(e) => handleInputChange('month', e.target.value)}
                        min="1"
                        max="12"
                        placeholder="MM"
                        className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-pink-500 focus:border-pink-500 text-gray-800 placeholder-gray-500"
                        aria-label="Month of last period"
                    />
                </div>
                <div>
                    <label htmlFor={`${idPrefix}Year`} className="block text-xs font-medium text-gray-500">Year</label>
                    <input
                        type="number"
                        id={`${idPrefix}Year`}
                        name="year"
                        value={value.year}
                        onChange={(e) => handleInputChange('year', e.target.value)}
                        min={currentYear - 10}
                        max={currentYear}
                        placeholder="YYYY"
                        className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-pink-500 focus:border-pink-500 text-gray-800 placeholder-gray-500"
                        aria-label="Year of last period"
                    />
                </div>
            </div>
        </div>
    );
};


const App: React.FC = () => {
  const [cycleData, setCycleData] = useState<CycleData | null>(() => {
    const savedData = localStorage.getItem('cycleData');
    return savedData ? JSON.parse(savedData) : null;
  });

  const [symptoms, setSymptoms] = useState<SymptomLog>(() => {
    const savedSymptoms = localStorage.getItem('symptoms');
    return savedSymptoms ? JSON.parse(savedSymptoms) : {};
  });

  const [moods, setMoods] = useState<MoodLog>(() => {
    const savedMoods = localStorage.getItem('moods');
    return savedMoods ? JSON.parse(savedMoods) : {};
  });

  const [activeView, setActiveView] = useState<ActiveView>('calendar');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const today = new Date();
  const [tempDate, setTempDate] = useState({
    day: today.getDate(),
    month: today.getMonth() + 1,
    year: today.getFullYear(),
  });
  const [tempCycleLength, setTempCycleLength] = useState<number>(28);
  const [tempPeriodLength, setTempPeriodLength] = useState<number>(5);

  const currentPhase = useMemo(() => {
    if (!cycleData) return null;
    return getCurrentPhase(cycleData);
  }, [cycleData]);

  const handleSaveSettings = () => {
    const { year, month, day } = tempDate;
    const newData: CycleData = {
      lastPeriodStart: new Date(Date.UTC(year, month - 1, day)).toISOString(),
      cycleLength: tempCycleLength,
      periodLength: tempPeriodLength,
    };
    setCycleData(newData);
    localStorage.setItem('cycleData', JSON.stringify(newData));
    setIsSettingsOpen(false); // Close modal on save
  };
  
  const handleOpenSettings = () => {
    if (cycleData) {
      const d = new Date(cycleData.lastPeriodStart);
      setTempDate({
          day: d.getUTCDate(),
          month: d.getUTCMonth() + 1,
          year: d.getUTCFullYear(),
      });
      setTempCycleLength(cycleData.cycleLength);
      setTempPeriodLength(cycleData.periodLength);
      setIsSettingsOpen(true);
    }
  };

  const handleSymptomChange = (date: string, newSymptoms: string[]) => {
    const updatedSymptoms = { ...symptoms, [date]: newSymptoms };
    setSymptoms(updatedSymptoms);
    localStorage.setItem('symptoms', JSON.stringify(updatedSymptoms));
  };

  const handleMoodChange = (date: string, newMood: Mood) => {
    const updatedMoods = { ...moods, [date]: newMood };
    setMoods(updatedMoods);
    localStorage.setItem('moods', JSON.stringify(updatedMoods));
  };

  const NavItem = ({ view, icon, label }: { view: ActiveView, icon: React.ReactNode, label: string }) => (
    <button
      onClick={() => setActiveView(view)}
      className={`flex flex-col items-center justify-center w-full py-2 text-xs sm:text-sm transition-colors duration-200 ${
        activeView === view ? 'text-pink-600' : 'text-gray-500 hover:text-pink-500'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );

  if (!cycleData) {
    return (
      <div className="min-h-screen bg-pink-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-8 space-y-6">
          <div className="text-center">
            <h1 className="text-3xl font-bold text-gray-800">Welcome to Utero</h1>
            <p className="text-gray-500 mt-2">Let's set up your cycle details to get started.</p>
          </div>
          <div className="space-y-8">
            <DateInputGroup
                value={tempDate}
                onChange={setTempDate}
                idPrefix="initial"
            />
            <NumberStepper
                label="Average Cycle Length"
                value={tempCycleLength}
                onValueChange={setTempCycleLength}
                min={20}
                max={45}
                unit="days"
            />
            <NumberStepper
                label="Average Period Length"
                value={tempPeriodLength}
                onValueChange={setTempPeriodLength}
                min={2}
                max={10}
                unit="days"
            />
          </div>
          <button onClick={handleSaveSettings} className="w-full bg-pink-600 text-white font-bold py-3 px-4 rounded-lg hover:bg-pink-700 transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-pink-500">
            Get Started
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="min-h-screen bg-pink-50 text-gray-800 font-sans">
        <div className="container mx-auto max-w-4xl pb-24">
          <header className="relative text-center pt-8 pb-4">
            <h1 className="text-4xl font-bold text-pink-600">Utero</h1>
            {currentPhase && <p className="text-gray-600 mt-1 text-lg">Current Phase: <span className="font-semibold">{currentPhase}</span></p>}
            <button onClick={handleOpenSettings} className="absolute top-8 right-4 p-2 text-gray-500 hover:text-pink-600" aria-label="Open settings">
                <SettingsIcon className="w-6 h-6" />
            </button>
          </header>
          
          <main className="p-4 bg-white rounded-2xl shadow-lg min-h-[60vh]">
            {activeView === 'calendar' && <CalendarView cycleData={cycleData} symptoms={symptoms} />}
            {activeView === 'symptoms' && <SymptomTracker symptoms={symptoms} onSymptomChange={handleSymptomChange} moods={moods} onMoodChange={handleMoodChange} />}
            {activeView === 'nutrition' && <NutritionAdvisor phase={currentPhase!} />}
            {activeView === 'products' && <ProductAdvisor />}
          </main>
        </div>
        <nav className="fixed bottom-0 left-0 right-0 bg-white shadow-[0_-2px_10px_rgba(0,0,0,0.05)] border-t border-gray-200">
          <div className="flex justify-around max-w-4xl mx-auto">
            <NavItem view="calendar" label="Calendar" icon={<CalendarIcon className="w-6 h-6 mb-1" />} />
            <NavItem view="symptoms" label="Symptoms" icon={<SymptomsIcon className="w-6 h-6 mb-1" />} />
            <NavItem view="nutrition" label="Nutrition" icon={<NutritionIcon className="w-6 h-6 mb-1" />} />
            <NavItem view="products" label="Products" icon={<ProductIcon className="w-6 h-6 mb-1" />} />
          </div>
        </nav>
      </div>
      
      {isSettingsOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50" role="dialog" aria-modal="true" aria-labelledby="settings-title">
            <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-8 space-y-6">
                <h2 id="settings-title" className="text-2xl font-bold text-gray-800 text-center">Update Cycle Info</h2>
                <div className="space-y-8">
                    <DateInputGroup
                        value={tempDate}
                        onChange={setTempDate}
                        idPrefix="update"
                    />
                    <NumberStepper
                        label="Average Cycle Length"
                        value={tempCycleLength}
                        onValueChange={setTempCycleLength}
                        min={20}
                        max={45}
                        unit="days"
                    />
                    <NumberStepper
                        label="Average Period Length"
                        value={tempPeriodLength}
                        onValueChange={setTempPeriodLength}
                        min={2}
                        max={10}
                        unit="days"
                    />
                </div>
                <div className="flex items-center space-x-4">
                    <button onClick={() => setIsSettingsOpen(false)} className="w-full bg-gray-200 text-gray-800 font-bold py-3 px-4 rounded-lg hover:bg-gray-300 transition-colors duration-300">
                        Cancel
                    </button>
                    <button onClick={handleSaveSettings} className="w-full bg-pink-600 text-white font-bold py-3 px-4 rounded-lg hover:bg-pink-700 transition-colors duration-300">
                        Save Changes
                    </button>
                </div>
            </div>
        </div>
      )}

      <VoiceAssistant />
    </>
  );
};

export default App;
