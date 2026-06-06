import React, { useEffect, useState, useRef } from 'react';
import {
  Box, Flex, VStack, HStack, Text, Input, IconButton,
  useToast, Spinner
} from '@chakra-ui/react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  ref, onValue, push, onChildAdded, onDisconnect,
  set, remove, get, query, orderByChild, endAt
} from 'firebase/database';
import { db, MSG_TTL, IMG_TTL, CLOUDINARY_PRESET, CLOUDINARY_UPLOAD_URL } from '../config/firebase';
import { FiSend, FiPaperclip, FiArrowLeft } from 'react-icons/fi';

function formatTime(ts) {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
}

function linkify(text) {
  const urlRe = /(https?:\/\/[^\s<>"']+)/g;
  const parts = text.split(urlRe);
  return parts.map((p, i) => urlRe.test(p)
    ? <Box as="a" key={i} href={p} target="_blank" rel="noopener" color="brand.300" textDecoration="underline">{p}</Box>
    : p
  );
}

export default function Room() {
  const { id: roomId } = useParams();
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [onlineCount, setOnlineCount] = useState(0);
  const [typers, setTypers] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [headerTitle, setHeaderTitle] = useState('');
  const bottomRef = useRef(null);
  const typingTimer = useRef(null);

  const isDM = roomId.startsWith('dm_');
  const myTypingRef = useRef(null);

  useEffect(() => {
    if (!currentUser) { navigate('/auth'); return; }

    const messagesDbRef = ref(db, `rooms/${roomId}/messages`);
    const presenceRef   = ref(db, `rooms/${roomId}/presence`);
    const typingRef     = ref(db, `rooms/${roomId}/typing`);
    const myPresRef     = ref(db, `rooms/${roomId}/presence/${currentUser.username}`);
    myTypingRef.current = ref(db, `rooms/${roomId}/typing/${currentUser.username}`);

    // Derive header title for DMs
    if (isDM) {
      const parts = roomId.replace('dm_', '').split('_');
      setHeaderTitle(parts.find(p => p !== currentUser.username) || 'DM');
    } else {
      setHeaderTitle(roomId);
    }

    set(myPresRef, { online: true, name: currentUser.username });
    onDisconnect(myPresRef).remove();

    const u1 = onValue(presenceRef, s => setOnlineCount(s.exists() ? Object.keys(s.val()).length : 0));
    const u2 = onValue(typingRef, s => {
      if (s.exists()) {
        setTypers(Object.entries(s.val()).filter(([n]) => n !== currentUser.username).map(([n]) => n));
      } else setTypers([]);
    });

    // Purge expired messages
    const purge = async () => {
      const cutoff = Date.now() - MSG_TTL;
      const oq = query(messagesDbRef, orderByChild('ts'), endAt(cutoff));
      const s = await get(oq);
      if (s.exists()) {
        const dels = [];
        s.forEach(c => dels.push(remove(ref(db, `rooms/${roomId}/messages/${c.key}`))));
        await Promise.all(dels);
      }
    };
    purge();
    const purgeInt = setInterval(purge, 5 * 60 * 1000);

    const u3 = onChildAdded(messagesDbRef, snap => {
      const msg = snap.val();
      const ttl = (msg.imageUrl || msg.videoUrl) ? IMG_TTL : MSG_TTL;
      if (msg.ts && Date.now() - msg.ts > ttl) return;
      setMessages(prev => {
        if (prev.some(m => m.id === snap.key)) return prev;
        return [...prev, { ...msg, id: snap.key }];
      });
    });

    return () => {
      remove(myPresRef);
      if (myTypingRef.current) remove(myTypingRef.current);
      u1(); u2(); u3();
      clearInterval(purgeInt);
      if (typingTimer.current) clearTimeout(typingTimer.current);
    };
  }, [roomId, currentUser, navigate]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, typers]);

  const handleInput = e => {
    setInput(e.target.value);
    if (myTypingRef.current) set(myTypingRef.current, true);
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => { if (myTypingRef.current) remove(myTypingRef.current); }, 2000);
  };

  const sendMessage = async () => {
    if (!input.trim()) return;
    const text = input.trim();
    setInput('');
    if (myTypingRef.current) remove(myTypingRef.current);
    if (typingTimer.current) clearTimeout(typingTimer.current);
    const now = Date.now();
    await push(ref(db, `rooms/${roomId}/messages`), {
      text, name: currentUser.username, avatar: currentUser.avatar || null, ts: now
    });
    await set(ref(db, `rooms/${roomId}/lastActivity`), now);
  };

  const handleUpload = async e => {
    const file = e.target.files[0];
    if (!file) return;
    const isImg = file.type.startsWith('image/');
    const isVid = file.type.startsWith('video/');
    if (!isImg && !isVid) return toast({ title: 'Only images or videos', status: 'warning' });
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('upload_preset', CLOUDINARY_PRESET);
      const r = await fetch(CLOUDINARY_UPLOAD_URL, { method: 'POST', body: form });
      const j = await r.json();
      if (j.error) throw new Error(j.error.message);
      const now = Date.now();
      const payload = { name: currentUser.username, avatar: currentUser.avatar || null, ts: now };
      if (isImg) payload.imageUrl = j.secure_url;
      else payload.videoUrl = j.secure_url;
      await push(ref(db, `rooms/${roomId}/messages`), payload);
      await set(ref(db, `rooms/${roomId}/lastActivity`), now);
    } catch (err) {
      toast({ title: 'Upload failed', description: err.message, status: 'error' });
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  // Group consecutive messages from the same sender
  const grouped = messages.reduce((acc, msg) => {
    const last = acc[acc.length - 1];
    if (last && last[0].name === msg.name && !last[0].imageUrl && !msg.imageUrl) {
      last.push(msg);
    } else {
      acc.push([msg]);
    }
    return acc;
  }, []);

  return (
    <Flex h="100dvh" w="100%" direction="column" bg="#080b14" overflow="hidden">
      {/* Header */}
      <Box
        px={4}
        pt="max(52px, env(safe-area-inset-top) + 10px)"
        pb={3}
        bg="rgba(8,11,20,0.95)"
        backdropFilter="blur(20px)"
        borderBottom="1px solid rgba(255,255,255,0.05)"
        flexShrink={0}
      >
        <Flex align="center" gap={3}>
          <IconButton
            icon={<FiArrowLeft size={20} />}
            variant="ghost" size="sm" color="whiteAlpha.700"
            _hover={{ color: 'white', bg: 'rgba(255,255,255,0.06)' }}
            borderRadius="10px"
            onClick={() => navigate('/')}
            aria-label="Back"
          />
          <Box
            w="36px" h="36px" borderRadius={isDM ? 'full' : '10px'}
            bg="rgba(108,99,255,0.18)" border="1.5px solid rgba(108,99,255,0.3)"
            display="flex" alignItems="center" justifyContent="center" fontSize="16px" flexShrink={0}
          >
            {isDM ? '👤' : '🔐'}
          </Box>
          <VStack align="start" spacing={0} flex={1} minW={0}>
            <Text fontWeight="700" fontSize="15px" color="white" noOfLines={1} letterSpacing={isDM ? 'normal' : '0.08em'}
              fontFamily={isDM ? 'inherit' : 'monospace'}>
              {headerTitle}
            </Text>
            <HStack spacing={2}>
              <Box w="6px" h="6px" borderRadius="full" bg="#2ecc71" boxShadow="0 0 6px #2ecc71" />
              <Text fontSize="11px" color="whiteAlpha.400">{onlineCount} online · msgs expire 24h</Text>
            </HStack>
          </VStack>
        </Flex>
      </Box>

      {/* Messages */}
      <Box
        flex={1} overflowY="auto" px={4} py={3}
        css={{ scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' } }}
      >
        {messages.length === 0 && (
          <Flex direction="column" align="center" justify="center" h="100%" gap={3} opacity={0.4} py={10}>
            <Text fontSize="40px">💬</Text>
            <Text fontSize="13px" color="whiteAlpha.600" textAlign="center">
              No messages yet.<br />Be the first to say something!
            </Text>
          </Flex>
        )}

        {grouped.map((group, gi) => {
          const isMine = group[0].name === currentUser.username;
          const av = group[0].avatar;
          return (
            <Flex key={gi} w="full" justify={isMine ? 'flex-end' : 'flex-start'} mb={3} gap={2} align="flex-end">
              {/* Avatar — left side for theirs */}
              {!isMine && (
                <Box w="28px" h="28px" borderRadius="full" flexShrink={0} mb="2px"
                  bg="rgba(108,99,255,0.18)" border="1.5px solid rgba(108,99,255,0.25)"
                  display="flex" alignItems="center" justifyContent="center"
                  fontSize={av && !av.startsWith('http') ? '14px' : '10px'} overflow="hidden">
                  {av?.startsWith('http')
                    ? <Box as="img" src={av} w="100%" h="100%" objectFit="cover" />
                    : av || group[0].name.charAt(0).toUpperCase()}
                </Box>
              )}

              <VStack align={isMine ? 'flex-end' : 'flex-start'} spacing="2px" maxW="78%">
                {!isMine && (
                  <Text fontSize="11px" fontWeight="600" color="whiteAlpha.500" px={2} mb="2px">
                    {group[0].name}
                  </Text>
                )}
                {group.map((msg, mi) => (
                  <Box key={msg.id}>
                    {msg.imageUrl && (
                      <Box borderRadius="16px" overflow="hidden" maxW="220px" border="1px solid rgba(255,255,255,0.08)">
                        <Box as="img" src={msg.imageUrl} w="100%" display="block" />
                      </Box>
                    )}
                    {msg.videoUrl && (
                      <Box borderRadius="16px" overflow="hidden" maxW="220px" border="1px solid rgba(255,255,255,0.08)">
                        <Box as="video" src={msg.videoUrl} controls w="100%" display="block" />
                      </Box>
                    )}
                    {msg.text && (
                      <Box
                        px={4} py={2}
                        bg={isMine
                          ? 'linear-gradient(135deg, rgba(108,99,255,0.7), rgba(74,67,204,0.8))'
                          : 'rgba(255,255,255,0.07)'}
                        backdropFilter="blur(8px)"
                        border={isMine ? '1px solid rgba(108,99,255,0.4)' : '1px solid rgba(255,255,255,0.08)'}
                        borderRadius={
                          isMine
                            ? mi === group.length-1 ? '18px 18px 4px 18px' : '18px 18px 18px 18px'
                            : mi === group.length-1 ? '18px 18px 18px 4px' : '18px 18px 18px 18px'
                        }
                        boxShadow={isMine ? '0 2px 12px rgba(108,99,255,0.25)' : 'none'}
                      >
                        <Text fontSize="14px" color="white" lineHeight="1.5" whiteSpace="pre-wrap" wordBreak="break-word">
                          {linkify(msg.text)}
                        </Text>
                        {mi === group.length-1 && (
                          <Text fontSize="10px" color={isMine ? 'rgba(255,255,255,0.5)' : 'whiteAlpha.400'}
                            textAlign={isMine ? 'right' : 'left'} mt={1}>
                            {formatTime(msg.ts)}
                          </Text>
                        )}
                      </Box>
                    )}
                  </Box>
                ))}
              </VStack>
            </Flex>
          );
        })}

        {/* Typing indicator */}
        {typers.length > 0 && (
          <Flex align="flex-end" gap={2} mb={2}>
            <Box w="28px" h="28px" borderRadius="full" bg="rgba(108,99,255,0.18)"
              border="1.5px solid rgba(108,99,255,0.25)"
              display="flex" alignItems="center" justifyContent="center" fontSize="10px">
              {typers[0].charAt(0).toUpperCase()}
            </Box>
            <Box px={4} py="10px" bg="rgba(255,255,255,0.07)"
              border="1px solid rgba(255,255,255,0.08)" borderRadius="18px 18px 18px 4px">
              <HStack spacing="3px">
                {[0,1,2].map(i => (
                  <Box key={i} w="5px" h="5px" borderRadius="full" bg="whiteAlpha.500"
                    style={{ animation: `typingBounce 1.2s ease-in-out ${i*0.2}s infinite` }} />
                ))}
              </HStack>
            </Box>
          </Flex>
        )}

        <div ref={bottomRef} />
      </Box>

      {/* Composer */}
      <Box
        px={4} pt={2}
        pb="max(16px, env(safe-area-inset-bottom) + 4px)"
        bg="rgba(8,11,20,0.95)"
        backdropFilter="blur(20px)"
        borderTop="1px solid rgba(255,255,255,0.05)"
        flexShrink={0}
      >
        <HStack spacing={2} align="center">
          <IconButton
            icon={uploading ? <Spinner size="xs" /> : <FiPaperclip size={18} />}
            variant="ghost" size="md" color="whiteAlpha.600"
            _hover={{ color: 'brand.300', bg: 'rgba(108,99,255,0.1)' }}
            borderRadius="12px" h="44px" w="44px"
            onClick={() => document.getElementById('chat-upload').click()}
            isDisabled={uploading}
            aria-label="Upload"
          />
          <input type="file" id="chat-upload" hidden accept="image/*,video/*" onChange={handleUpload} />

          <Box
            flex={1}
            bg="rgba(255,255,255,0.06)"
            border="1.5px solid rgba(255,255,255,0.09)"
            borderRadius="22px"
            px={4} py={2}
            minH="44px"
            display="flex" alignItems="center"
            _focusWithin={{ borderColor: 'rgba(108,99,255,0.5)', boxShadow: '0 0 0 3px rgba(108,99,255,0.12)' }}
            transition="all 0.2s"
          >
            <Box
              as="textarea"
              w="100%" border="none" outline="none"
              bg="transparent" color="white"
              fontSize="14px" lineHeight="1.5"
              resize="none" rows={1}
              placeholder="Type a message…"
              placeholderColor="rgba(255,255,255,0.25)"
              value={input}
              onChange={handleInput}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
              style={{
                overflow: 'hidden',
                maxHeight: '100px',
                overflowY: 'auto',
                fontFamily: 'inherit',
                caretColor: '#6c63ff',
              }}
              onInput={e => {
                e.target.style.height = 'auto';
                e.target.style.height = Math.min(e.target.scrollHeight, 100) + 'px';
              }}
              _placeholder={{ color: 'rgba(255,255,255,0.25)' }}
            />
          </Box>

          <IconButton
            icon={<FiSend size={18} />}
            size="md" h="44px" w="44px" borderRadius="12px"
            bg={input.trim() ? 'linear-gradient(135deg, #6c63ff, #4a43cc)' : 'rgba(255,255,255,0.06)'}
            color={input.trim() ? 'white' : 'whiteAlpha.300'}
            border={input.trim() ? '1px solid rgba(108,99,255,0.5)' : '1px solid rgba(255,255,255,0.07)'}
            boxShadow={input.trim() ? '0 2px 12px rgba(108,99,255,0.3)' : 'none'}
            _hover={{ transform: 'scale(1.05)' }}
            _active={{ transform: 'scale(0.95)' }}
            transition="all 0.2s"
            isDisabled={!input.trim()}
            onClick={sendMessage}
            aria-label="Send"
          />
        </HStack>
      </Box>

      <style>{`
        @keyframes typingBounce {
          0%, 60%, 100% { transform: translateY(0); opacity: 0.4; }
          30% { transform: translateY(-4px); opacity: 1; }
        }
        textarea::placeholder { color: rgba(255,255,255,0.25); }
      `}</style>
    </Flex>
  );
}
