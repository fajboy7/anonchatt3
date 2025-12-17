import { NextResponse } from 'next/server';
import { database } from '@/lib/firebase';
import { 
  ref, 
  push, 
  set, 
  get, 
  query, 
  orderByChild, 
  limitToLast, 
  startAt,
  update,
  remove
} from 'firebase/database';
import { v4 as uuidv4 } from 'uuid';

// Daftar kata kasar yang dilarang
const BANNED_WORDS = [
  'anjing', 'babi', 'kontol', 'memek', 'bangsat', 'bajingan', 'tolol', 
  'bodoh', 'goblok', 'idiot', 'bego', 'kampret', 'setan', 'iblis',
  'tai', 'fuck', 'shit', 'bitch', 'asshole', 'damn', 'ngentot',
  'jancok', 'cuk', 'asu', 'kimak', 'peler', 'pentil', 'coli',
  'pepek', 'jembut', 'bencong', 'pelacur', 'lonte', 'perek',
  'monyet', 'anjir', 'bangke', 'sialan', 'keparat', 'kunyuk'
];

// Function untuk detect kata kasar
function containsProfanity(text) {
  const lowerText = text.toLowerCase();
  
  for (const word of BANNED_WORDS) {
    // Check exact word with boundaries
    const regex = new RegExp(`\\b${word}\\b|${word}`, 'i');
    if (regex.test(lowerText)) {
      return { found: true, word: word };
    }
  }
  
  return { found: false };
}

// Pairing algorithm - match waiting users
async function processPairing(username) {
  try {
    // Check if user already in a room
    const roomsRef = ref(database, 'anonchat/private_rooms');
    const roomsSnapshot = await get(roomsRef);
    
    if (roomsSnapshot.exists()) {
      const rooms = roomsSnapshot.val();
      for (const roomId in rooms) {
        const room = rooms[roomId];
        if (room.active && room.users && room.users.includes(username)) {
          return roomId;
        }
      }
    }

    // Find another user waiting
    const queueRef = ref(database, 'anonchat/pairing_queue');
    const queueSnapshot = await get(queueRef);
    
    if (queueSnapshot.exists()) {
      const queue = queueSnapshot.val();
      
      for (const queueUsername in queue) {
        const queueUser = queue[queueUsername];
        if (queueUsername !== username && queueUser.status === 'waiting') {
          // Create new room
          const roomId = uuidv4();
          const roomRef = ref(database, `anonchat/private_rooms/${roomId}`);
          
          await set(roomRef, {
            roomId,
            users: [username, queueUsername],
            createdAt: Date.now(),
            lastActivity: Date.now(),
            active: true
          });

          // Update both users status
          await update(ref(database, `anonchat/pairing_queue/${username}`), {
            status: 'paired',
            roomId
          });
          
          await update(ref(database, `anonchat/pairing_queue/${queueUsername}`), {
            status: 'paired',
            roomId
          });

          return roomId;
        }
      }
    }

    return null; // No match yet
  } catch (error) {
    console.error('Pairing error:', error);
    return null;
  }
}

export async function GET(request, { params }) {
  const path = params.path ? params.path.join('/') : '';

  try {
    // Public messages
    if (path === 'messages') {
      const messagesRef = ref(database, 'anonchat/messages');
      const messagesQuery = query(messagesRef, orderByChild('timestamp'), limitToLast(100));
      const snapshot = await get(messagesQuery);
      
      const messages = [];
      if (snapshot.exists()) {
        const data = snapshot.val();
        for (const key in data) {
          messages.push({
            id: key,
            username: data[key].username,
            message: data[key].message,
            timestamp: data[key].timestamp
          });
        }
      }
      
      return NextResponse.json({ 
        success: true, 
        messages: messages.sort((a, b) => a.timestamp - b.timestamp)
      });
    }

    // Online users count
    if (path === 'users/online') {
      const fiveMinutesAgo = Date.now() - 5 * 60 * 1000;
      const usersRef = ref(database, 'anonchat/users');
      const snapshot = await get(usersRef);
      
      let onlineCount = 0;
      if (snapshot.exists()) {
        const users = snapshot.val();
        for (const username in users) {
          if (users[username].lastSeen >= fiveMinutesAgo) {
            onlineCount++;
          }
        }
      }
      
      return NextResponse.json({ 
        success: true, 
        count: onlineCount 
      });
    }

    // Pairing status
    if (path === 'pairing/status') {
      const { searchParams } = new URL(request.url);
      const username = searchParams.get('username');

      if (!username) {
        return NextResponse.json({ 
          success: false, 
          error: 'Username required' 
        }, { status: 400 });
      }

      const queueRef = ref(database, `anonchat/pairing_queue/${username}`);
      const snapshot = await get(queueRef);
      
      if (!snapshot.exists()) {
        return NextResponse.json({ 
          success: true,
          status: 'idle',
          roomId: null
        });
      }

      const queueEntry = snapshot.val();
      return NextResponse.json({ 
        success: true,
        status: queueEntry.status || 'idle',
        roomId: queueEntry.roomId || null
      });
    }

    // Private messages for a room
    if (path.startsWith('private-messages/')) {
      const roomId = path.split('/')[1];
      
      if (!roomId) {
        return NextResponse.json({ 
          success: false, 
          error: 'Room ID required' 
        }, { status: 400 });
      }

      const messagesRef = ref(database, `anonchat/private_messages/${roomId}`);
      const messagesQuery = query(messagesRef, orderByChild('timestamp'), limitToLast(100));
      const snapshot = await get(messagesQuery);
      
      const messages = [];
      if (snapshot.exists()) {
        const data = snapshot.val();
        for (const key in data) {
          messages.push({
            id: key,
            username: data[key].username,
            message: data[key].message,
            timestamp: data[key].timestamp
          });
        }
      }
      
      return NextResponse.json({ 
        success: true, 
        messages: messages.sort((a, b) => a.timestamp - b.timestamp)
      });
    }

    // Get room info
    if (path.startsWith('room/')) {
      const roomId = path.split('/')[1];
      
      const roomRef = ref(database, `anonchat/private_rooms/${roomId}`);
      const snapshot = await get(roomRef);
      
      if (!snapshot.exists()) {
        return NextResponse.json({ 
          success: false, 
          error: 'Room not found' 
        }, { status: 404 });
      }

      const room = snapshot.val();
      return NextResponse.json({ 
        success: true,
        room: {
          roomId: room.roomId,
          users: room.users,
          active: room.active
        }
      });
    }

    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  } catch (error) {
    console.error('GET Error:', error);
    return NextResponse.json({ 
      success: false, 
      error: error.message 
    }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  const path = params.path ? params.path.join('/') : '';

  try {
    const body = await request.json();

    // Public messages
    if (path === 'messages') {
      const { username, message } = body;
      
      if (!username || !message) {
        return NextResponse.json({ 
          success: false, 
          error: 'Username and message required' 
        }, { status: 400 });
      }

      if (message.length > 500) {
        return NextResponse.json({ 
          success: false, 
          error: 'Message too long (max 500 characters)' 
        }, { status: 400 });
      }

      // Check for profanity
      const profanityCheck = containsProfanity(message);
      if (profanityCheck.found) {
        return NextResponse.json({ 
          success: false, 
          error: '⚠️ Pesan mengandung kata tidak pantas dan tidak dapat dikirim. Harap gunakan bahasa yang sopan.' 
        }, { status: 400 });
      }

      const messagesRef = ref(database, 'anonchat/messages');
      const newMessageRef = push(messagesRef);
      const messageId = newMessageRef.key;
      
      const newMessage = {
        username,
        message,
        timestamp: Date.now()
      };

      await set(newMessageRef, newMessage);
      
      return NextResponse.json({ 
        success: true, 
        message: {
          id: messageId,
          ...newMessage
        }
      });
    }

    // Heartbeat
    if (path === 'users/heartbeat') {
      const { username } = body;
      
      if (!username) {
        return NextResponse.json({ 
          success: false, 
          error: 'Username required' 
        }, { status: 400 });
      }

      const userRef = ref(database, `anonchat/users/${username}`);
      await set(userRef, {
        username,
        lastSeen: Date.now()
      });
      
      return NextResponse.json({ success: true });
    }

    // Join pairing queue
    if (path === 'pairing/join') {
      const { username } = body;
      
      if (!username) {
        return NextResponse.json({ 
          success: false, 
          error: 'Username required' 
        }, { status: 400 });
      }

      // Add to queue
      const queueRef = ref(database, `anonchat/pairing_queue/${username}`);
      await set(queueRef, {
        username, 
        joinedAt: Date.now(),
        status: 'waiting'
      });

      // Try to find a match
      const roomId = await processPairing(username);

      return NextResponse.json({ 
        success: true,
        status: roomId ? 'paired' : 'waiting',
        roomId
      });
    }

    // Leave private chat
    if (path === 'pairing/leave') {
      const { username } = body;
      
      if (!username) {
        return NextResponse.json({ 
          success: false, 
          error: 'Username required' 
        }, { status: 400 });
      }

      // Remove from queue
      const queueRef = ref(database, `anonchat/pairing_queue/${username}`);
      await remove(queueRef);

      // Deactivate room
      const roomsRef = ref(database, 'anonchat/private_rooms');
      const roomsSnapshot = await get(roomsRef);
      
      if (roomsSnapshot.exists()) {
        const rooms = roomsSnapshot.val();
        for (const roomId in rooms) {
          const room = rooms[roomId];
          if (room.active && room.users && room.users.includes(username)) {
            await update(ref(database, `anonchat/private_rooms/${roomId}`), {
              active: false
            });
          }
        }
      }

      return NextResponse.json({ success: true });
    }

    // Send private message
    if (path.startsWith('private-messages/')) {
      const roomId = path.split('/')[1];
      const { username, message } = body;
      
      if (!username || !message) {
        return NextResponse.json({ 
          success: false, 
          error: 'Username and message required' 
        }, { status: 400 });
      }

      if (message.length > 500) {
        return NextResponse.json({ 
          success: false, 
          error: 'Message too long (max 500 characters)' 
        }, { status: 400 });
      }

      // Check for profanity
      const profanityCheck = containsProfanity(message);
      if (profanityCheck.found) {
        return NextResponse.json({ 
          success: false, 
          error: '⚠️ Pesan mengandung kata tidak pantas dan tidak dapat dikirim. Harap gunakan bahasa yang sopan.' 
        }, { status: 400 });
      }

      // Verify room exists and user is in it
      const roomRef = ref(database, `anonchat/private_rooms/${roomId}`);
      const roomSnapshot = await get(roomRef);

      if (!roomSnapshot.exists()) {
        return NextResponse.json({ 
          success: false, 
          error: 'Room not found or inactive' 
        }, { status: 404 });
      }

      const room = roomSnapshot.val();
      if (!room.active || !room.users || !room.users.includes(username)) {
        return NextResponse.json({ 
          success: false, 
          error: 'Room not found or inactive' 
        }, { status: 404 });
      }

      const messagesRef = ref(database, `anonchat/private_messages/${roomId}`);
      const newMessageRef = push(messagesRef);
      const messageId = newMessageRef.key;
      
      const newMessage = {
        username,
        message,
        timestamp: Date.now()
      };

      await set(newMessageRef, newMessage);
      
      // Update room activity
      await update(ref(database, `anonchat/private_rooms/${roomId}`), {
        lastActivity: Date.now()
      });
      
      return NextResponse.json({ 
        success: true, 
        message: {
          id: messageId,
          ...newMessage
        }
      });
    }

    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  } catch (error) {
    console.error('POST Error:', error);
    return NextResponse.json({ 
      success: false, 
      error: error.message 
    }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  return NextResponse.json({ error: 'Method not allowed' }, { status: 405 });
}

export async function PUT(request, { params }) {
  return NextResponse.json({ error: 'Method not allowed' }, { status: 405 });
}
