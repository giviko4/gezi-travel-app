import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Users, Heart, MapPin, CheckCircle, Clock } from 'lucide-react';

interface PlanningQuizProps {
  onBack: () => void;
  onComplete: (data: any) => void;
}

const PlanningQuiz: React.FC<PlanningQuizProps> = ({ onBack, onComplete }) => {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({ people: '', passion: '', type: '' });

  const questions = [
    { key: 'people', icon: Users, title: 'How many people are traveling?', options: ['1', '2', '3-5', '6+'] },
    { key: 'passion', icon: Heart, title: 'What is your main passion?', options: ['Wine', 'Gastronomy', 'Culture', 'Adventure'] },
    { key: 'type', icon: MapPin, title: 'What type of places do you love?', options: ['Hidden Gems', 'Popular Spots', 'Luxury', 'Authentic/Local'] }
  ];

  const handleSelect = (option: string) => {
    const newAnswers = { ...answers, [questions[step].key]: option };
    setAnswers(newAnswers);
    if (step < questions.length - 1) {
      setStep(step + 1);
    } else {
      onComplete(newAnswers);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      className="p-6 pt-12 min-h-screen bg-zinc-50 dark:bg-zinc-950 pb-32"
    >
      <button onClick={onBack} className="mb-8 text-zinc-500 hover:text-zinc-900 dark:hover:text-white">
        <span className="material-symbols-outlined">arrow_back</span>
      </button>

      <div className="max-w-md mx-auto">
        <div className="mb-8">
          <div className="h-2 bg-zinc-200 dark:bg-zinc-800 rounded-full overflow-hidden">
            <div className="h-full bg-primary transition-all" style={{ width: `${((step + 1) / questions.length) * 100}%` }} />
          </div>
          <p className="text-xs text-zinc-500 mt-2">Step {step + 1} of {questions.length}</p>
        </div>

        <h2 className="text-2xl font-black text-zinc-900 dark:text-white mb-8 flex items-center gap-3">
          {React.createElement(questions[step].icon, { className: "text-primary" })}
          {questions[step].title}
        </h2>

        <div className="space-y-3">
          {questions[step].options.map((option) => (
            <button 
              key={option}
              onClick={() => handleSelect(option)}
              className="w-full text-left bg-white dark:bg-zinc-900 p-4 rounded-2xl border border-zinc-200 dark:border-white/5 hover:border-primary transition-all font-bold"
            >
              {option}
            </button>
          ))}
        </div>
      </div>
    </motion.div>
  );
};

export default PlanningQuiz;
