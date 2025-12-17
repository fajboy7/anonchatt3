'use client';

import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { MessageCircle, Users, Send, UserPlus, LogOut, Loader2 } from 'lucide-react';

function generateUsername() {
  const randomNum = Math.floor(Math.random() * 9999);
  return `Anon-${randomNum.toString().padStart(4, '0')}`;
}

export default function App() {
  const [username, setUsername] = useState('');
  const [mode, setMode] = useState('public'); // 'public' or 'private'
  
  // Public chat state
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [onlineCount, setOnlineCount] = useState(0);
  const [loading, setLoading] = useState(false);
  
  // Private chat state
  const [pairingStatus, setPairingStatus] = useState('idle'); // 'idle', 'waiting', 'paired'
  const [roomId, setRoomId] = useState(null);
  const [privateMessages, setPrivateMessages] = useState([]);
  const [newPrivateMessage, setNewPrivateMessage] = useState('');
  const [privateLoading, setPrivateLoading] = useState(false);
  const [partnerUsername, setPartnerUsername] = useState('');
  
  const scrollRef = useRef(null);
  const privateScrollRef = useRef(null);

  useEffect(() => {
    // Generate username on mount
    const storedUsername = localStorage.getItem('anonUsername');
    if (storedUsername) {
      setUsername(storedUsername);
    } else {
      const newUsername = generateUsername();
      setUsername(newUsername);
      localStorage.setItem('anonUsername', newUsername);
    }
  }, []);

  // Public chat effects
  useEffect(() => {
    if (!username || mode !== 'public') return;

    fetchMessages();
    fetchOnlineCount();

    const messageInterval = setInterval(fetchMessages, 2000);
    const onlineInterval = setInterval(fetchOnlineCount, 5000);
    const heartbeatInterval = setInterval(() => {
      sendHeartbeat();
    }, 30000);

    sendHeartbeat();

    return () => {
      clearInterval(messageInterval);
      clearInterval(onlineInterval);
      clearInterval(heartbeatInterval);
    };
  }, [username, mode]);

  // Private chat effects
  useEffect(() => {
    if (!username || mode !== 'private') return;

    // Check pairing status
    const checkStatus = async () => {
      try {
        const response = await fetch(`/api/pairing/status?username=${username}`);
        const data = await response.json();
        
        if (data.success) {
          setPairingStatus(data.status);
          if (data.roomId) {
            setRoomId(data.roomId);
          }
        }
      } catch (error) {
        console.error('Error checking pairing status:', error);
      }
    };

    checkStatus();
    const statusInterval = setInterval(checkStatus, 2000);

    return () => {
      clearInterval(statusInterval);
    };
  }, [username, mode]);

  // Fetch private messages when paired
  useEffect(() => {
    if (!roomId || pairingStatus !== 'paired') return;

    const fetchPrivateMessages = async () => {
      try {
        const response = await fetch(`/api/private-messages/${roomId}`);
        const data = await response.json();
        
        if (data.success) {
          setPrivateMessages(data.messages);
        }
      } catch (error) {
        console.error('Error fetching private messages:', error);
      }
    };

    // Fetch room info to get partner name
    const fetchRoomInfo = async () => {
      try {
        const response = await fetch(`/api/room/${roomId}`);
        const data = await response.json();
        
        if (data.success && data.room) {
          const partner = data.room.users.find(u => u !== username);
          setPartnerUsername(partner || 'Partner');
        }
      } catch (error) {
        console.error('Error fetching room info:', error);
      }
    };

    fetchPrivateMessages();
    fetchRoomInfo();
    
    const messagesInterval = setInterval(fetchPrivateMessages, 2000);

    return () => {
      clearInterval(messagesInterval);
    };
  }, [roomId, pairingStatus, username]);

  // Auto scroll
  useEffect(() => {
    if (scrollRef.current && mode === 'public') {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, mode]);

  useEffect(() => {
    if (privateScrollRef.current && mode === 'private') {
      privateScrollRef.current.scrollTop = privateScrollRef.current.scrollHeight;
    }
  }, [privateMessages, mode]);

  const fetchMessages = async () => {
    try {
      const response = await fetch('/api/messages');
      const data = await response.json();
      if (data.success) {
        setMessages(data.messages);
      }
    } catch (error) {
      console.error('Error fetching messages:', error);
    }
  };

  const fetchOnlineCount = async () => {
    try {
      const response = await fetch('/api/users/online');
      const data = await response.json();
      if (data.success) {
        setOnlineCount(data.count);
      }
    } catch (error) {
      console.error('Error fetching online count:', error);
    }
  };

  const sendHeartbeat = async () => {
    try {
      await fetch('/api/users/heartbeat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username })
      });
    } catch (error) {
      console.error('Error sending heartbeat:', error);
    }
  };

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim() || loading) return;

    setLoading(true);
    try {
      const response = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          username, 
          message: newMessage.trim() 
        })
      });

      const data = await response.json();
      if (data.success) {
        setNewMessage('');
        fetchMessages();
      } else {
        alert(data.error || 'Failed to send message');
      }
    } catch (error) {
      console.error('Error sending message:', error);
      alert('Failed to send message');
    } finally {
      setLoading(false);
    }
  };

  const joinPairing = async () => {
    try {
      const response = await fetch('/api/pairing/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username })
      });

      const data = await response.json();
      if (data.success) {
        setPairingStatus(data.status);
        if (data.roomId) {
          setRoomId(data.roomId);
        }
      }
    } catch (error) {
      console.error('Error joining pairing:', error);
    }
  };

  const leavePairing = async () => {
    try {
      await fetch('/api/pairing/leave', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username })
      });

      setPairingStatus('idle');
      setRoomId(null);
      setPrivateMessages([]);
      setPartnerUsername('');
    } catch (error) {
      console.error('Error leaving pairing:', error);
    }
  };

  const sendPrivateMessage = async (e) => {
    e.preventDefault();
    if (!newPrivateMessage.trim() || privateLoading || !roomId) return;

    setPrivateLoading(true);
    try {
      const response = await fetch(`/api/private-messages/${roomId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          username, 
          message: newPrivateMessage.trim() 
        })
      });

      const data = await response.json();
      if (data.success) {
        setNewPrivateMessage('');
      } else {
        alert(data.error || 'Failed to send message');
      }
    } catch (error) {
      console.error('Error sending private message:', error);
      alert('Failed to send message');
    } finally {
      setPrivateLoading(false);
    }
  };

  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('id-ID', { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-3 mb-2">
            <MessageCircle className="w-10 h-10 text-indigo-600" />
            <h1 className="text-4xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
              AnonChat
            </h1>
          </div>
          <p className="text-muted-foreground">Chat anonim - Public room atau 1-on-1 private</p>
        </div>

        {/* Mode Selector */}
        <Tabs value={mode} onValueChange={setMode} className="mb-6">
          <TabsList className="grid w-full max-w-md mx-auto grid-cols-2">
            <TabsTrigger value="public" data-testid="tab-public-chat">
              <Users className="w-4 h-4 mr-2" />
              Chat Publik
            </TabsTrigger>
            <TabsTrigger value="private" data-testid="tab-private-chat">
              <UserPlus className="w-4 h-4 mr-2" />
              Chat 1-on-1
            </TabsTrigger>
          </TabsList>

          {/* PUBLIC CHAT */}
          <TabsContent value="public" className="mt-6">
            {/* Stats Bar */}
            <div className="flex gap-4 mb-6 justify-center">
              <Badge variant="secondary" className="text-sm px-4 py-2">
                <Users className="w-4 h-4 mr-2 inline" />
                {onlineCount} Online
              </Badge>
              <Badge variant="outline" className="text-sm px-4 py-2">
                Username: <span className="font-bold ml-1">{username}</span>
              </Badge>
            </div>

            {/* Chat Card */}
            <Card className="shadow-xl">
              <CardHeader className="bg-gradient-to-r from-indigo-500 to-purple-500 text-white rounded-t-lg">
                <CardTitle className="flex items-center gap-2">
                  <MessageCircle className="w-5 h-5" />
                  Chat Room Publik
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {/* Messages Area */}
                <ScrollArea className="h-[500px] p-4" ref={scrollRef}>
                  {messages.length === 0 ? (
                    <div className="text-center text-muted-foreground py-20">
                      <MessageCircle className="w-16 h-16 mx-auto mb-4 opacity-20" />
                      <p>Belum ada pesan. Mulai percakapan!</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {messages.map((msg) => (
                        <div 
                          key={msg.id} 
                          className={`flex flex-col ${
                            msg.username === username ? 'items-end' : 'items-start'
                          }`}
                        >
                          <div className="flex items-baseline gap-2 mb-1">
                            <span className={`text-xs font-semibold ${
                              msg.username === username 
                                ? 'text-indigo-600' 
                                : 'text-gray-600'
                            }`}>
                              {msg.username}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {formatTime(msg.timestamp)}
                            </span>
                          </div>
                          <div className={`rounded-2xl px-4 py-2 max-w-[80%] break-words ${
                            msg.username === username
                              ? 'bg-indigo-600 text-white rounded-br-sm'
                              : 'bg-gray-100 text-gray-900 rounded-bl-sm'
                          }`}>
                            {msg.message}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </ScrollArea>

                {/* Message Input */}
                <div className="border-t p-4 bg-gray-50">
                  <form onSubmit={sendMessage} className="flex gap-2">
                    <Input
                      type="text"
                      placeholder="Ketik pesan... (max 500 karakter)"
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      maxLength={500}
                      className="flex-1"
                      disabled={loading}
                      data-testid="public-message-input"
                    />
                    <Button 
                      type="submit" 
                      disabled={loading || !newMessage.trim()}
                      className="bg-indigo-600 hover:bg-indigo-700"
                      data-testid="public-send-button"
                    >
                      <Send className="w-4 h-4 mr-2" />
                      Kirim
                    </Button>
                  </form>
                  <p className="text-xs text-muted-foreground mt-2">
                    {newMessage.length}/500 karakter
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Footer */}
            <div className="text-center mt-6 text-sm text-muted-foreground">
              <p>💬 Pesan di-update otomatis setiap 2 detik</p>
            </div>
          </TabsContent>

          {/* PRIVATE CHAT */}
          <TabsContent value="private" className="mt-6">
            <div className="flex gap-4 mb-6 justify-center">
              <Badge variant="outline" className="text-sm px-4 py-2">
                Username: <span className="font-bold ml-1">{username}</span>
              </Badge>
              {pairingStatus === 'paired' && (
                <Badge variant="default" className="text-sm px-4 py-2 bg-green-600">
                  Terhubung dengan {partnerUsername}
                </Badge>
              )}
            </div>

            {/* Idle State - Not in queue */}
            {pairingStatus === 'idle' && (
              <Card className="shadow-xl">
                <CardContent className="p-12 text-center">
                  <UserPlus className="w-20 h-20 mx-auto mb-6 text-indigo-400" />
                  <h2 className="text-2xl font-bold mb-4">Chat 1-on-1 Anonim</h2>
                  <p className="text-muted-foreground mb-6">
                    Sistem akan mencarikan Anda partner chat secara random.
                    <br />
                    Klik tombol di bawah untuk mulai mencari!
                  </p>
                  <Button 
                    onClick={joinPairing}
                    size="lg"
                    className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700"
                    data-testid="find-partner-button"
                  >
                    <UserPlus className="w-5 h-5 mr-2" />
                    Cari Partner Chat
                  </Button>
                </CardContent>
              </Card>
            )}

            {/* Waiting State */}
            {pairingStatus === 'waiting' && (
              <Card className="shadow-xl">
                <CardContent className="p-12 text-center">
                  <Loader2 className="w-20 h-20 mx-auto mb-6 text-indigo-600 animate-spin" />
                  <h2 className="text-2xl font-bold mb-4">Mencari Partner...</h2>
                  <p className="text-muted-foreground mb-6">
                    Mohon tunggu, sistem sedang mencarikan partner chat untuk Anda.
                  </p>
                  <Button 
                    onClick={leavePairing}
                    variant="outline"
                    data-testid="cancel-search-button"
                  >
                    <LogOut className="w-4 h-4 mr-2" />
                    Batal
                  </Button>
                </CardContent>
              </Card>
            )}

            {/* Paired State - Private Chat */}
            {pairingStatus === 'paired' && roomId && (
              <Card className="shadow-xl">
                <CardHeader className="bg-gradient-to-r from-green-500 to-teal-500 text-white rounded-t-lg">
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <MessageCircle className="w-5 h-5" />
                      Chat Pribadi dengan {partnerUsername}
                    </CardTitle>
                    <Button 
                      onClick={leavePairing}
                      variant="secondary"
                      size="sm"
                      data-testid="leave-chat-button"
                    >
                      <LogOut className="w-4 h-4 mr-2" />
                      Keluar
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  {/* Messages Area */}
                  <ScrollArea className="h-[500px] p-4" ref={privateScrollRef}>
                    {privateMessages.length === 0 ? (
                      <div className="text-center text-muted-foreground py-20">
                        <MessageCircle className="w-16 h-16 mx-auto mb-4 opacity-20" />
                        <p>Mulai percakapan dengan {partnerUsername}!</p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {privateMessages.map((msg) => (
                          <div 
                            key={msg.id} 
                            className={`flex flex-col ${
                              msg.username === username ? 'items-end' : 'items-start'
                            }`}
                          >
                            <div className="flex items-baseline gap-2 mb-1">
                              <span className={`text-xs font-semibold ${
                                msg.username === username 
                                  ? 'text-green-600' 
                                  : 'text-gray-600'
                              }`}>
                                {msg.username === username ? 'Anda' : partnerUsername}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {formatTime(msg.timestamp)}
                              </span>
                            </div>
                            <div className={`rounded-2xl px-4 py-2 max-w-[80%] break-words ${
                              msg.username === username
                                ? 'bg-green-600 text-white rounded-br-sm'
                                : 'bg-gray-100 text-gray-900 rounded-bl-sm'
                            }`}>
                              {msg.message}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </ScrollArea>

                  {/* Message Input */}
                  <div className="border-t p-4 bg-gray-50">
                    <form onSubmit={sendPrivateMessage} className="flex gap-2">
                      <Input
                        type="text"
                        placeholder="Ketik pesan... (max 500 karakter)"
                        value={newPrivateMessage}
                        onChange={(e) => setNewPrivateMessage(e.target.value)}
                        maxLength={500}
                        className="flex-1"
                        disabled={privateLoading}
                        data-testid="private-message-input"
                      />
                      <Button 
                        type="submit" 
                        disabled={privateLoading || !newPrivateMessage.trim()}
                        className="bg-green-600 hover:bg-green-700"
                        data-testid="private-send-button"
                      >
                        <Send className="w-4 h-4 mr-2" />
                        Kirim
                      </Button>
                    </form>
                    <p className="text-xs text-muted-foreground mt-2">
                      {newPrivateMessage.length}/500 karakter
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Footer */}
            <div className="text-center mt-6 text-sm text-muted-foreground">
              <p>🔒 Chat pribadi Anda terenkripsi dan anonim</p>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
