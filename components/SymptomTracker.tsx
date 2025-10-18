import React, { useState, useCallback, useEffect } from 'react';
import type { SymptomLog, MoodLog, Mood } from '../types';
import { getSymptomAdvice, getMoodQuote, generateCatImage } from '../services/geminiService';

interface SymptomTrackerProps {
  symptoms: SymptomLog;
  onSymptomChange: (date: string, newSymptoms: string[]) => void;
  moods: MoodLog;
  onMoodChange: (date: string, mood: Mood) => void;
}

const commonSymptoms = [
  'Cramps', 'Headache', 'Bloating', 'Fatigue', 'Cravings', 'Mood Swings',
  'Acne', 'Tender Breasts', 'Nausea', 'Backache', 'Anxiety', 'Insomnia'
];

const moods: Mood[] = ['Very Sad', 'Sad', 'Neutral', 'Happy', 'Very Happy'];

// --- Icon Components ---
const FaceIcon = ({ mood, className }: { mood: Mood, className?: string }) => {
    const baseClass = `w-12 h-12 ${className || ''}`;
    switch (mood) {
        case 'Very Sad':
            return <svg className={baseClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><path d="M16 16s-1.5-2-4-2-4 2-4 2"></path><line x1="9" y1="9" x2="9.01" y2="9"></line><line x1="15" y1="9" x2="15.01" y2="9"></line></svg>;
        case 'Sad':
            return <svg className={baseClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><path d="M16 16c-1.5-1-2.5-1-4-1s-2.5 0-4 1"></path><line x1="9" y1="9" x2="9.01" y2="9"></line><line x1="15" y1="9" x2="15.01" y2="9"></line></svg>;
        case 'Neutral':
            return <svg className={baseClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="8" y1="15" x2="16" y2="15"></line><line x1="9" y1="9" x2="9.01" y2="9"></line><line x1="15" y1="9" x2="15.01" y2="9"></line></svg>;
        case 'Happy':
            return <svg className={baseClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><path d="M8 14s1.5 2 4 2 4-2 4-2"></path><line x1="9" y1="9" x2="9.01" y2="9"></line><line x1="15" y1="9" x2="15.01" y2="9"></line></svg>;
        case 'Very Happy':
            return <svg className={baseClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><path d="M8 14s1.5 3 4 3 4-3 4-3"></path><line x1="9" y1="9" x2="9.01" y2="9"></line><line x1="15" y1="9" x2="15.01" y2="9"></line></svg>;
        default: return null;
    }
}

const LoadingSpinner = () => (
    <div className="flex justify-center items-center p-4">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-pink-600"></div>
    </div>
);

const SymptomTracker: React.FC<SymptomTrackerProps> = ({ symptoms, onSymptomChange, moods: moodLog, onMoodChange }) => {
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [advice, setAdvice] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [quote, setQuote] = useState<string | null>(null);
  const [isQuoteLoading, setIsQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  const [catImageUrl, setCatImageUrl] = useState<string | null>(null);
  const [isCatImageLoading, setIsCatImageLoading] = useState(true);
  const [catImageError, setCatImageError] = useState<string | null>(null);

  useEffect(() => {
    const fetchCatImage = async () => {
        try {
            const imageUrl = await generateCatImage();
            setCatImageUrl(imageUrl);
        } catch (err) {
            setCatImageError("Couldn't load a cute cat for you.");
        } finally {
            setIsCatImageLoading(false);
        }
    };
    fetchCatImage();
  }, []); // Runs once on mount

  const resetAdviceState = () => {
    setAdvice(null);
    setError(null);
    setIsLoading(false);
  };

  const fetchQuote = useCallback(async (mood: Mood) => {
    setIsQuoteLoading(true);
    setQuote(null);
    setQuoteError(null);
    try {
      const result = await getMoodQuote(mood);
      setQuote(result);
    } catch (err) {
      setQuoteError("Couldn't fetch a quote right now.");
    } finally {
      setIsQuoteLoading(false);
    }
  }, []);

  useEffect(() => {
    const currentMoodForDate = moodLog[selectedDate];
    if (currentMoodForDate) {
      fetchQuote(currentMoodForDate);
    } else {
      setQuote(null);
      setQuoteError(null);
      setIsQuoteLoading(false);
    }
  }, [selectedDate, moodLog, fetchQuote]);


  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSelectedDate(e.target.value);
    resetAdviceState();
  };

  const handleMoodSelection = (mood: Mood) => {
    onMoodChange(selectedDate, mood);
    fetchQuote(mood);
  };

  const toggleSymptom = (symptom: string) => {
    const currentSymptoms = symptoms[selectedDate] || [];
    const newSymptoms = currentSymptoms.includes(symptom)
      ? currentSymptoms.filter(s => s !== symptom)
      : [...currentSymptoms, symptom];
    onSymptomChange(selectedDate, newSymptoms);
    resetAdviceState();
  };

  const selectedSymptoms = symptoms[selectedDate] || [];
  const selectedMood = moodLog[selectedDate];

  const fetchAdvice = useCallback(async () => {
    const inputsForAI = [...selectedSymptoms];
    if (selectedMood) {
        inputsForAI.push(`My mood is: ${selectedMood}`);
    }

    if (inputsForAI.length === 0) return;

    setIsLoading(true);
    setError(null);
    setAdvice(null);
    try {
      const result = await getSymptomAdvice(inputsForAI);
      setAdvice(result);
    } catch (err) {
      setError("Sorry, we couldn't fetch advice right now. Please try again later.");
    } finally {
      setIsLoading(false);
    }
  }, [selectedSymptoms, selectedMood]);


  return (
    <div className="p-4">
      <h2 className="text-2xl font-bold text-gray-800 mb-4">Daily Check-in</h2>
      <div className="mb-6">
        <label htmlFor="symptomDate" className="block text-sm font-medium text-gray-700 mb-1">Select Date</label>
        <input
          type="date"
          id="symptomDate"
          value={selectedDate}
          onChange={handleDateChange}
          className="w-full max-w-xs px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-pink-500 focus:border-pink-500"
        />
      </div>
      
      <p className="font-semibold mb-3">On {new Date(selectedDate + 'T00:00:00').toLocaleDateString()}, I'm feeling...</p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div>
          <h3 className="font-semibold text-gray-800 mb-3">Symptoms</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {commonSymptoms.map(symptom => (
              <button
                key={symptom}
                onClick={() => toggleSymptom(symptom)}
                className={`px-4 py-3 rounded-lg text-sm font-medium transition-all duration-200 border-2 ${
                  selectedSymptoms.includes(symptom)
                    ? 'bg-pink-500 text-white border-pink-500'
                    : 'bg-white text-gray-700 border-gray-200 hover:border-pink-300'
                }`}
              >
                {symptom}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-6 md:mt-0">
            <div className="flex justify-center items-center mb-4 h-40">
                {isCatImageLoading && <p className="text-gray-500">Generating a cute cat...</p>}
                {catImageError && <p className="text-sm text-red-500">{catImageError}</p>}
                {catImageUrl && !isCatImageLoading && (
                    <img src={catImageUrl} alt="An AI-generated cute cartoon cat sleeping peacefully" className="w-40 h-auto" />
                )}
            </div>
            <h3 className="font-semibold text-gray-800 mb-3 text-center">How are you feeling?</h3>
            <div className="flex justify-around items-center bg-gray-50 p-4 rounded-lg">
                {moods.map(mood => (
                    <button key={mood} onClick={() => handleMoodSelection(mood)} className={`p-2 rounded-full transition-colors ${selectedMood === mood ? 'bg-pink-100' : 'hover:bg-gray-200'}`} aria-label={mood}>
                        <FaceIcon mood={mood} className={selectedMood === mood ? 'text-pink-500' : 'text-gray-400'}/>
                    </button>
                ))}
            </div>
            <div className="mt-3 min-h-[4rem] flex items-center justify-center">
                {isQuoteLoading && <p className="text-sm text-gray-500">Fetching a little motivation for you...</p>}
                {quoteError && <p className="text-sm text-red-500">{quoteError}</p>}
                {quote && !isQuoteLoading && (
                    <blockquote className="p-3 bg-purple-50 border-l-4 border-purple-300 text-center rounded-r-lg">
                        <p className="text-purple-800 italic">"{quote}"</p>
                    </blockquote>
                )}
            </div>
        </div>
      </div>
      
      {(selectedSymptoms.length > 0 || selectedMood) && (
        <div className="mt-8">
          <button
            onClick={fetchAdvice}
            disabled={isLoading}
            className="w-full px-6 py-3 bg-pink-600 text-white font-bold rounded-lg hover:bg-pink-700 transition-colors disabled:bg-pink-300"
          >
            {isLoading ? 'Getting Advice...' : 'Get AI-Powered Advice'}
          </button>
        </div>
      )}

      {isLoading && <LoadingSpinner />}
      {error && <div className="mt-4 p-4 bg-red-100 text-red-700 rounded-lg">{error}</div>}

      {advice && (
        <div className="mt-6 p-4 bg-pink-50 border border-pink-200 rounded-lg">
          <h3 className="text-lg font-bold text-pink-800 mb-2">AI-Powered Suggestions</h3>
          <p className="text-gray-700 whitespace-pre-line">{advice}</p>
        </div>
      )}

    </div>
  );
};

export default SymptomTracker;