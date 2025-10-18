
import React, { useState, useCallback } from 'react';
import { getNutritionAdvice } from '../services/geminiService';
import type { Phase, NutritionAdvice } from '../types';

interface NutritionAdvisorProps {
  phase: Phase;
}

const LoadingSpinner = () => (
    <div className="flex justify-center items-center p-8">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-pink-600"></div>
    </div>
);

const AdviceCard = ({ title, items, color }: { title: string, items: string[], color: string }) => (
    <div className={`bg-${color}-50 p-4 rounded-lg`}>
        <h3 className={`text-lg font-bold text-${color}-800 mb-2`}>{title}</h3>
        <ul className="space-y-1 list-disc list-inside text-gray-700">
            {items.map((item, index) => <li key={index}>{item}</li>)}
        </ul>
    </div>
);

const NutritionAdvisor: React.FC<NutritionAdvisorProps> = ({ phase }) => {
  const [advice, setAdvice] = useState<NutritionAdvice | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchAdvice = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    setAdvice(null);
    try {
      const result = await getNutritionAdvice(phase);
      setAdvice(result);
    } catch (err) {
      setError("Sorry, we couldn't fetch your personalized nutrition advice right now. Please try again later.");
    } finally {
      setIsLoading(false);
    }
  }, [phase]);

  return (
    <div className="p-4">
      <h2 className="text-2xl font-bold text-gray-800 mb-2">Nutrition Advisor</h2>
      <p className="text-gray-600 mb-4">
        Get AI-powered nutrition tips tailored for your current <span className="font-semibold">{phase}</span> phase.
      </p>

      <button
        onClick={fetchAdvice}
        disabled={isLoading}
        className="px-6 py-2 bg-pink-600 text-white font-semibold rounded-lg hover:bg-pink-700 transition-colors disabled:bg-pink-300"
      >
        {isLoading ? 'Getting Advice...' : 'Get Nutrition Advice'}
      </button>

      {isLoading && <LoadingSpinner />}
      {error && <div className="mt-4 p-4 bg-red-100 text-red-700 rounded-lg">{error}</div>}
      
      {advice && (
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <AdviceCard title="Foods to Eat" items={advice.foodsToEat} color="green" />
          <AdviceCard title="Foods to Avoid" items={advice.foodsToAvoid} color="red" />
        </div>
      )}
    </div>
  );
};

export default NutritionAdvisor;
