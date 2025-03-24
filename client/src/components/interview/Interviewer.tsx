import React, { useState, useEffect } from "react";
import { InterviewerAvatar } from "./InterviewerAvatar";

interface InterviewerProps {
  question: string;
  speaking?: boolean;
  onFinishedSpeaking?: () => void;
  className?: string;
  avatarType?: "svg" | "photo" | "video";
}

export const Interviewer: React.FC<InterviewerProps> = ({
  question,
  speaking = true,
  onFinishedSpeaking,
  className = "",
  avatarType = "photo"
}) => {
  const [displayedText, setDisplayedText] = useState("");
  const [isSpeaking, setIsSpeaking] = useState(speaking);
  const typingSpeed = 40; // milliseconds per character (adjust for faster/slower typing)

  // Simulate typing/speaking effect
  useEffect(() => {
    if (!speaking) {
      setDisplayedText(question);
      setIsSpeaking(false);
      return;
    }

    let currentIndex = 0;
    setDisplayedText("");
    setIsSpeaking(true);

    const typingInterval = setInterval(() => {
      if (currentIndex < question.length) {
        setDisplayedText(prev => prev + question[currentIndex]);
        currentIndex++;
      } else {
        clearInterval(typingInterval);
        setIsSpeaking(false);
        if (onFinishedSpeaking) {
          onFinishedSpeaking();
        }
      }
    }, typingSpeed);

    return () => {
      clearInterval(typingInterval);
    };
  }, [question, speaking, onFinishedSpeaking]);

  return (
    <div className={`flex flex-col items-center ${className}`}>
      <InterviewerAvatar 
        speaking={isSpeaking} 
        className="w-32 h-32 mb-4"
        avatarType={avatarType}
      />
      
      <div className="p-4 bg-blue-50 rounded-lg max-w-lg w-full relative">
        {/* Singaporean interviewer name & role */}
        <div className="font-medium text-blue-700 mb-2">Mei Lin | Career Coach</div>
        
        <div className="text-gray-800">
          {displayedText}
          {isSpeaking && <span className="inline-block w-2 h-4 bg-blue-500 ml-1 animate-pulse"></span>}
        </div>
        
        {/* Speech bubble pointer */}
        <div 
          className="absolute w-4 h-4 bg-blue-50 transform rotate-45"
          style={{ top: '-8px', left: '50%', marginLeft: '-8px' }}
        ></div>
      </div>
    </div>
  );
};