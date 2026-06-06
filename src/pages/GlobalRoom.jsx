import React, { useEffect, useState, useRef } from 'react';
import {
  Box, Flex, VStack, HStack, Text, Input, IconButton
} from '@chakra-ui/react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  ref, onValue, push, onChildAdded, onDisconnect,
  set, remove, get, query, orderByChild, endAt
} from 'firebase/database';
import { db, GLOBAL_MSG_TTL } from '../config/firebase';
import { FiSend, FiArrowLeft } from 'react-icons/fi';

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

export default function GlobalRoom() {
  const { guestUser, logoutGuest } = useAuth();
  const navigate = useNavigate();

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [onlineCount, setOnlineCount] = useState(0);
  const bottomRef = useRef(null);

  useEffect(() => {
    if (!guestUser || !guestUser.isGuest) { navigate('/auth'); return; }

    const messagesDbRef = ref(db, `global/messages`);
    const presenceRef   = ref(db, `global/presence`);
    const myPresRef     = ref(db, `global/presence/${guestUser.username}`);

    set(myPresRef, { online: true, name: guestUser.username });
    onDisconnect(myPresRef).remove();

    const u1 = onValue(presenceRef, s => setOnlineCount(s.exists() ? Object.keys(s.val()).length : 0));

    // Purge expired messages (15 mins)
    const purge = async () => {
      const cutoff = Date.now() - GLOBAL_MSG_TTL;
      const oq = query(messagesDbRef, orderByChild('ts'), endAt(cutoff));
      const s = await get(oq);
      if (s.exists()) {
        const dels = [];
        s.forEach(c => dels.push(remove(ref(db, `global/messages/${c.key}`))));
        await Promise.all(dels);
      }
    };
    purge();
    const purgeInt = setInterval(purge, 5 * 60 * 1000);

    const u3 = onChildAdded(messagesDbRef, snap => {
      const msg = snap.val();
      if (msg.ts && Date.now() - msg.ts > GLOBAL_MSG_TTL) return;
      setMessages(prev => {
        if (prev.some(m => m.id === snap.key)) return prev;
        return [...prev, { ...msg, id: snap.key }];
      });
    });

    return () => {
      remove(myPresRef);
      u1(); u3();
      clearInterval(purgeInt);
    };
  }, [guestUser, navigate]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleInput = e => {
    setInput(e.target.value);
  };

  const sendMessage = async () => {
    if (!input.trim()) return;
    const text = input.trim();
    setInput('');
    const now = Date.now();
    await push(ref(db, `global/messages`), {
      text, name: guestUser.username, avatar: null, ts: now
    });
  };

  const handleExit = () => {
      logoutGuest();
      navigate('/auth');
  }

  const grouped = messages.reduce((acc, msg) => {
    const last = acc[acc.length - 1];
    if (last && last[0].name === msg.name) {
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
            onClick={handleExit}
            aria-label="Leave"
          />
          <Box
            w="36px" h="36px" borderRadius="10px"
            bg="rgba(108,99,255,0.18)" border="1.5px solid rgba(108,99,255,0.3)"
            display="flex" alignItems="center" justifyContent="center" fontSize="16px" flexShrink={0}
          >
            🌍
          </Box>
          <VStack align="start" spacing={0} flex={1} minW={0}>
            <Text fontWeight="700" fontSize="15px" color="white" noOfLines={1} letterSpacing="0.08em"
              fontFamily="monospace">
              GLOBAL CHAT
            </Text>
            <HStack spacing={2}>
              <Box w="6px" h="6px" borderRadius="full" bg="#2ecc71" boxShadow="0 0 6px #2ecc71" />
              <Text fontSize="11px" color="whiteAlpha.400">{onlineCount} online · msgs expire 3d</Text>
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
            <Text fontSize="40px">🌍</Text>
            <Text fontSize="13px" color="whiteAlpha.600" textAlign="center">
              Welcome to the Global Chat.<br />Say hello!
            </Text>
          </Flex>
        )}

        {grouped.map((group, gi) => {
          const isMine = guestUser && group[0].name === guestUser.username;
          return (
            <Flex key={gi} w="full" justify={isMine ? 'flex-end' : 'flex-start'} mb={3} gap={2} align="flex-end">
              {/* Avatar — left side for theirs */}
              {!isMine && (
                <Box w="28px" h="28px" borderRadius="full" flexShrink={0} mb="2px"
                  bg="rgba(108,99,255,0.18)" border="1.5px solid rgba(108,99,255,0.25)"
                  display="flex" alignItems="center" justifyContent="center"
                  fontSize="10px" overflow="hidden">
                  {group[0].name.charAt(0).toUpperCase()}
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
        textarea::placeholder { color: rgba(255,255,255,0.25); }
      `}</style>
    </Flex>
  );
}
