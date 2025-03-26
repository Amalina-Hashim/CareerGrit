import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Play, Pause, Download, RotateCcw } from "lucide-react";

interface VideoReviewProps {
  videoBlob: Blob;
  questionText: string;
  questionNumber: number;
  onDelete?: () => void;
  disableControls?: boolean;
}

export function VideoReview({
  videoBlob,
  questionText,
  questionNumber,
  onDelete,
  disableControls = false
}: VideoReviewProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoUrl, setVideoUrl] = useState<string>("");

  useEffect(() => {
    // Create a URL for the video blob
    const url = URL.createObjectURL(videoBlob);
    setVideoUrl(url);
    
    // Clean up the URL when component unmounts
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [videoBlob]);

  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const handleVideoEvents = () => {
    if (videoRef.current) {
      videoRef.current.onplay = () => setIsPlaying(true);
      videoRef.current.onpause = () => setIsPlaying(false);
      videoRef.current.onended = () => setIsPlaying(false);
    }
  };
  
  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = videoUrl;
    a.download = `interview-question-${questionNumber}.webm`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className={`${disableControls ? 'h-full' : 'space-y-3'}`}>
      {!disableControls && (
        <div className="bg-gray-100 p-3 rounded-lg">
          <h3 className="font-medium text-sm text-gray-700 mb-1">
            Question {questionNumber}:
          </h3>
          <p className="text-gray-600 text-sm">{questionText}</p>
        </div>
      )}
      
      <div className="relative rounded-lg overflow-hidden bg-black flex items-center justify-center w-full h-full">
        <video 
          ref={videoRef} 
          src={videoUrl}
          className="w-auto h-full object-contain"
          onLoadedMetadata={handleVideoEvents}
        />
      </div>
      
      {!disableControls && (
        <div className="flex justify-between">
          <div className="flex space-x-2">
            <Button 
              variant="outline" 
              size="sm"
              onClick={togglePlay}
              className="flex items-center"
            >
              {isPlaying ? <Pause className="h-4 w-4 mr-1" /> : <Play className="h-4 w-4 mr-1" />}
              {isPlaying ? "Pause" : "Play"}
            </Button>
            
            <Button 
              variant="outline" 
              size="sm"
              onClick={handleDownload}
              className="flex items-center"
            >
              <Download className="h-4 w-4 mr-1" />
              Download
            </Button>
          </div>
          
          {onDelete && (
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={onDelete}
              className="text-red-500 hover:text-red-700 hover:bg-red-50"
            >
              <RotateCcw className="h-4 w-4 mr-1" />
              Re-record
            </Button>
          )}
        </div>
      )}
    </div>
  );
}