import { useState, useEffect, useRef } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2, Video, VideoOff, Mic, MicOff, Share2, Users } from 'lucide-react';

interface JitsiMeetProps {
  roomName: string;
  displayName: string;
  onClose?: () => void;
  isActive?: boolean;
}

// Define the Jitsi API options interface
interface JitsiMeetOptions {
  roomName: string;
  width: string;
  height: string;
  configOverwrite?: Record<string, any>;
  interfaceConfigOverwrite?: Record<string, any>;
  userInfo?: {
    displayName?: string;
  };
  parentNode?: HTMLElement | null;
}

export default function JitsiMeetRoom({ roomName, displayName, onClose, isActive = true }: JitsiMeetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [api, setApi] = useState<any>(null);
  const [participantCount, setParticipantCount] = useState(0);
  const [videoMuted, setVideoMuted] = useState(false);
  const [audioMuted, setAudioMuted] = useState(false);
  
  // Format room name to be URL-friendly
  const formattedRoomName = roomName.toLowerCase().replace(/[^a-zA-Z0-9]/g, '-');
  
  // Define the Jitsi domain - using the free public one by default
  const domain = 'meet.jit.si';
  
  // Create the options for the Jitsi meet API
  const options: JitsiMeetOptions = {
    roomName: formattedRoomName,
    width: '100%',
    height: '500px',
    configOverwrite: {
      startWithAudioMuted: true,
      startWithVideoMuted: true,
      prejoinPageEnabled: false,
      disableDeepLinking: true
    },
    interfaceConfigOverwrite: {
      DISABLE_JOIN_LEAVE_NOTIFICATIONS: true,
      TOOLBAR_BUTTONS: [
        'microphone', 'camera', 'closedcaptions', 'desktop', 'fullscreen',
        'fodeviceselection', 'hangup', 'profile', 'chat', 'recording',
        'livestreaming', 'etherpad', 'sharedvideo', 'settings', 'raisehand',
        'videoquality', 'filmstrip', 'feedback', 'stats', 'shortcuts',
        'tileview', 'videobackgroundblur', 'download', 'help', 'mute-everyone',
        'security'
      ],
      SHOW_JITSI_WATERMARK: false,
      SHOW_WATERMARK_FOR_GUESTS: false,
    },
    userInfo: {
      displayName: displayName
    }
  };
  
  useEffect(() => {
    // Don't initialize if not active
    if (!isActive) return;
    
    // Check if we're in development (Replit preview) or production (deployed)
    const isDeployed = window.location.hostname.endsWith('.replit.app');
    
    if (isDeployed) {
      // PRODUCTION ENVIRONMENT - Use real Jitsi API
      console.log('Using real Jitsi implementation for production');
      
      // Load Jitsi Meet API script
      if (!window.JitsiMeetExternalAPI) {
        const script = document.createElement('script');
        script.src = `https://${domain}/external_api.js`;
        script.async = true;
        script.onload = initializeJitsiMeet;
        script.onerror = (err) => {
          console.error('Failed to load Jitsi API:', err);
          setError('Failed to load Jitsi Meet API. Check your network connection.');
          setLoading(false);
        };
        document.body.appendChild(script);
        
        return () => {
          try {
            document.body.removeChild(script);
          } catch (e) {
            // Script might have been removed already
            console.warn('Could not remove Jitsi script', e);
          }
        };
      } else {
        initializeJitsiMeet();
      }
    } else {
      // DEVELOPMENT ENVIRONMENT - Use mock implementation
      console.log('Using mock Jitsi implementation for testing');
      const mockJitsiTimer = setTimeout(() => {
        setLoading(false);
        setVideoMuted(true);
        setAudioMuted(true);
        setParticipantCount(1); // Just you in the room
      }, 2000);
      
      return () => {
        clearTimeout(mockJitsiTimer);
      };
    }
    
    // Cleanup function
    return () => {
      if (api) {
        api.dispose();
      }
    };
  }, [isActive, roomName]);
  
  const initializeJitsiMeet = () => {
    try {
      if (!containerRef.current) return;
      
      // Create a new options object that's properly typed for Jitsi API
      const jitsiOptions = {
        ...options,
        parentNode: containerRef.current
      };
      
      console.log('Attempting to initialize Jitsi Meet with options:', jitsiOptions);
      
      // Check if JitsiMeetExternalAPI is actually available
      if (!window.JitsiMeetExternalAPI) {
        console.error('JitsiMeetExternalAPI is not available on window object');
        setError('Could not load Jitsi Meet. This might be due to network restrictions.');
        setLoading(false);
        return;
      }
      
      // Initialize the Jitsi Meet API
      const jitsiApi = new window.JitsiMeetExternalAPI(domain, jitsiOptions);
      console.log('Jitsi Meet API initialized successfully');
      setApi(jitsiApi);
      
      // Event handlers
      jitsiApi.addListener('videoMuteStatusChanged', (muted: { muted: boolean }) => {
        setVideoMuted(muted.muted);
      });
      
      jitsiApi.addListener('audioMuteStatusChanged', (muted: { muted: boolean }) => {
        setAudioMuted(muted.muted);
      });
      
      jitsiApi.addListener('participantJoined', () => {
        setParticipantCount(prev => prev + 1);
      });
      
      jitsiApi.addListener('participantLeft', () => {
        setParticipantCount(prev => Math.max(0, prev - 1));
      });
      
      jitsiApi.addListener('readyToClose', () => {
        if (onClose) onClose();
      });
      
      // Initially set as muted
      jitsiApi.executeCommand('toggleAudio');
      jitsiApi.executeCommand('toggleVideo');
      
      setLoading(false);
    } catch (error: any) {
      console.error('Failed to initialize Jitsi Meet:', error);
      setError(`Failed to initialize Jitsi Meet: ${error.message || 'Unknown error'}`);
      setLoading(false);
    }
  };
  
  const handleToggleVideo = () => {
    if (api) {
      api.executeCommand('toggleVideo');
    }
  };
  
  const handleToggleAudio = () => {
    if (api) {
      api.executeCommand('toggleAudio');
    }
  };
  
  const handleShareScreen = () => {
    if (api) {
      api.executeCommand('toggleShareScreen');
    }
  };
  
  if (!isActive) {
    return null;
  }
  
  // Check if we're in development (Replit preview) or production (deployed)
  const isDeployed = window.location.hostname.endsWith('.replit.app');
  
  return (
    <Card className="w-full overflow-hidden">
      {loading ? (
        <div className="flex flex-col items-center justify-center h-[500px] bg-gray-100">
          <Loader2 className="h-8 w-8 animate-spin text-[#4A90E2] mb-4" />
          <p className="text-gray-600">Joining the virtual event room...</p>
        </div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center h-[500px] bg-gray-100">
          <VideoOff className="h-12 w-12 text-red-500 mb-4" />
          <p className="text-gray-800 font-semibold mb-2">Failed to join the event</p>
          <p className="text-gray-600 mb-4">{error}</p>
          <Button onClick={() => window.location.reload()}>Try Again</Button>
        </div>
      ) : (
        <>
          {isDeployed ? (
            // Real interface for production environment (when deployed)
            <div ref={containerRef} className="w-full h-[500px]" />
          ) : (
            // Mock interface for development environment (Replit preview)
            <div className="w-full h-[500px] bg-black flex flex-col items-center justify-center">
              <div className="text-white text-center mb-4">
                <h3 className="text-xl font-semibold">Mock Video Conference</h3>
                <p className="text-gray-400 mt-2">
                  This is a simulated video conference environment for testing purposes.
                </p>
                <p className="text-gray-400 mt-1">
                  When deployed, this will connect to the real Jitsi Meet API.
                </p>
              </div>
              
              <div className="flex items-center justify-center gap-4 mt-8">
                <div className="w-[200px] h-[150px] bg-gray-800 rounded-lg flex items-center justify-center relative">
                  <Video className="h-12 w-12 text-gray-600" />
                  <div className="absolute bottom-0 left-0 right-0 bg-gray-900 bg-opacity-70 py-1 px-2 text-xs text-white">
                    You (camera off)
                  </div>
                </div>
              </div>
            </div>
          )}
          
          <div className="p-4 bg-gray-50 border-t flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center space-x-4">
              <Button 
                variant={videoMuted ? "outline" : "default"}
                size="sm"
                onClick={handleToggleVideo}
                className="flex items-center"
              >
                {videoMuted ? <VideoOff className="h-4 w-4 mr-1" /> : <Video className="h-4 w-4 mr-1" />}
                {videoMuted ? "Start Video" : "Stop Video"}
              </Button>
              
              <Button 
                variant={audioMuted ? "outline" : "default"}
                size="sm"
                onClick={handleToggleAudio}
                className="flex items-center"
              >
                {audioMuted ? <MicOff className="h-4 w-4 mr-1" /> : <Mic className="h-4 w-4 mr-1" />}
                {audioMuted ? "Unmute" : "Mute"}
              </Button>
              
              <Button 
                variant="outline"
                size="sm"
                onClick={handleShareScreen}
                className="flex items-center"
              >
                <Share2 className="h-4 w-4 mr-1" />
                Share Screen
              </Button>
            </div>
            
            <div className="flex items-center">
              <span className="text-sm flex items-center gap-1 bg-gray-200 px-2 py-1 rounded-md">
                <Users className="h-4 w-4" />
                {participantCount} {participantCount === 1 ? 'participant' : 'participants'}
              </span>
              
              {onClose && (
                <Button 
                  variant="destructive"
                  size="sm"
                  onClick={onClose}
                  className="ml-2"
                >
                  Leave
                </Button>
              )}
            </div>
          </div>
        </>
      )}
    </Card>
  );
}

// Add this to the global Window interface
declare global {
  interface Window {
    JitsiMeetExternalAPI: any;
  }
}