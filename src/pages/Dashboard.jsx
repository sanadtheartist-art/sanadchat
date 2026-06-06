import React, { useEffect, useState } from 'react';
import {
  Box, Flex, VStack, HStack, Text, Input, Button,
  Avatar, useToast, Spinner, InputGroup, InputRightElement, IconButton
} from '@chakra-ui/react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { ref, get, set, remove } from 'firebase/database';
import { db, ROOM_TTL } from '../config/firebase';
import { FiSearch, FiPlus, FiLogOut, FiUser, FiMessageSquare, FiHash, FiArrowRight, FiCopy, FiTrash2 } from 'react-icons/fi';

const MAX_ROOMS = 3;
const MAX_MEMBERS = 100;

function genKey() {
  const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let k = '';
  for (let i = 0; i < 12; i++) { if (i && i % 4 === 0) k += '-'; k += c[Math.floor(Math.random()*c.length)]; }
  return k;
}

// ── Reusable glass card ──────────────────────────────────────────────────────
const GlassCard = ({ children, ...props }) => (
  <Box
    bg="rgba(255,255,255,0.04)"
    border="1px solid rgba(255,255,255,0.08)"
    borderRadius="20px"
    p={4}
    backdropFilter="blur(12px)"
    {...props}
  >{children}</Box>
);

// ── Small label ──────────────────────────────────────────────────────────────
const Label = ({ children }) => (
  <Text fontSize="11px" fontWeight="700" color="whiteAlpha.400"
    letterSpacing="0.1em" textTransform="uppercase" mb={3}>{children}</Text>
);

// ── Accent dot ───────────────────────────────────────────────────────────────
const Dot = ({ color = '#6c63ff' }) => (
  <Box w="8px" h="8px" borderRadius="full" bg={color}
    boxShadow={`0 0 8px ${color}`} flexShrink={0} />
);

export default function Dashboard() {
  const { currentUser, logoutUser } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [tab, setTab] = useState('rooms'); // 'rooms' | 'dms' | 'profile'
  const [rooms, setRooms] = useState([]);
  const [dms, setDms] = useState([]);
  const [joinKey, setJoinKey] = useState('');
  const [searchQ, setSearchQ] = useState('');
  const [searchResult, setSearchResult] = useState(null);
  const [searching, setSearching] = useState(false);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState('');

  useEffect(() => {
    if (!currentUser) { navigate('/auth'); return; }
    loadData();
  }, [currentUser]);

  const loadData = async () => {
    setLoading(true);
    try {
      const urRef = ref(db, `users/${currentUser.username}/rooms`);
      const rs = await get(urRef);
      const rKeys = rs.exists() ? Object.values(rs.val()) : [];
      const valid = [];
      for (const k of rKeys) {
        const s = await get(ref(db, `rooms/${k}`));
        if (s.exists()) {
          const d = s.val();
          if (Date.now() - (d.lastActivity || d.created || 0) > ROOM_TTL) {
            await remove(ref(db, `rooms/${k}`));
          } else {
            const ps = await get(ref(db, `rooms/${k}/presence`));
            valid.push({ key: k, members: ps.exists() ? Object.keys(ps.val()).length : 0 });
          }
        }
      }
      setRooms(valid);
      if (valid.length !== rKeys.length) {
        const m = {}; valid.forEach((r,i) => m[i] = r.key);
        await set(urRef, valid.length ? m : null);
      }

      const ds = await get(ref(db, `users/${currentUser.username}/dms`));
      setDms(ds.exists() ? Object.entries(ds.val()).map(([k,v]) => ({ ...v, nodeKey: k })) : []);
    } finally {
      setLoading(false);
    }
  };

  const createRoom = async () => {
    if (rooms.length >= MAX_ROOMS) return toast({ title: 'Max 3 rooms per account', status: 'warning' });
    const key = genKey(); const now = Date.now();
    await set(ref(db, `rooms/${key}`), { created: now, creator: currentUser.username, lastActivity: now });
    const urRef = ref(db, `users/${currentUser.username}/rooms`);
    const m = {}; [...rooms.map(r=>r.key), key].forEach((k,i) => m[i]=k);
    await set(urRef, m);
    loadData();
  };

  const joinRoom = async () => {
    const key = joinKey.trim().toUpperCase();
    if (key.length < 4) return toast({ title: 'Invalid room key', status: 'error' });
    const s = await get(ref(db, `rooms/${key}`));
    if (!s.exists()) return toast({ title: 'Room not found', status: 'error' });
    navigate(`/room/${key}`);
  };

  const handleSearch = async () => {
    if (!searchQ) return;
    setSearching(true);
    const q = searchQ.toLowerCase();
    try {
      const s = await get(ref(db, `users/${q}`));
      setSearchResult(s.exists() && q !== currentUser.username ? { username: q, ...s.val() } : null);
      if (!s.exists() || q === currentUser.username) toast({ title: 'User not found', status: 'info' });
    } finally { setSearching(false); }
  };

  const startDM = async (target) => {
    const tName = target.username;
    const dmKey = 'dm_' + [currentUser.username, tName].sort().join('_');
    await set(ref(db, `users/${currentUser.username}/dms/${tName}`), { name: tName, avatar: target.avatar||null, key: dmKey, ts: Date.now() });
    await set(ref(db, `users/${tName}/dms/${currentUser.username}`), { name: currentUser.username, avatar: currentUser.avatar||null, key: dmKey, ts: Date.now() });
    navigate(`/room/${dmKey}`);
  };

  const copyKey = async (key) => {
    await navigator.clipboard.writeText(key);
    setCopied(key); setTimeout(() => setCopied(''), 2000);
  };

  const deleteRoom = async (key) => {
    const urRef = ref(db, `users/${currentUser.username}/rooms`);
    const n = rooms.filter(r => r.key !== key);
    const m = {}; n.forEach((r,i) => m[i] = r.key);
    await set(urRef, n.length ? m : null);
    loadData();
  };

  const hideDM = async (nodeKey) => {
    await remove(ref(db, `users/${currentUser.username}/dms/${nodeKey}`));
    loadData();
  };

  if (!currentUser) return null;

  const myAv = currentUser.avatar;
  const initials = currentUser.username.charAt(0).toUpperCase();

  return (
    <Flex h="100dvh" w="100%" direction="column" bg="#080b14" overflow="hidden" position="relative">
      {/* Glow orb */}
      <Box position="absolute" top="-80px" right="-80px" w="300px" h="300px" borderRadius="full"
        bg="radial-gradient(circle, rgba(108,99,255,0.12) 0%, transparent 70%)" pointerEvents="none" />

      {/* Header */}
      <Box
        px={5} pt="max(52px, env(safe-area-inset-top) + 12px)" pb={4}
        bg="rgba(8,11,20,0.9)" backdropFilter="blur(20px)"
        borderBottom="1px solid rgba(255,255,255,0.05)"
        flexShrink={0}
      >
        <Flex align="center" justify="space-between">
          <HStack spacing={3}>
            <Box
              w="38px" h="38px" borderRadius="12px"
              bg={myAv && !myAv.startsWith('http') ? 'transparent' : 'rgba(108,99,255,0.2)'}
              border="1.5px solid rgba(108,99,255,0.3)"
              display="flex" alignItems="center" justifyContent="center"
              fontSize={myAv && !myAv.startsWith('http') ? '20px' : '14px'}
              overflow="hidden"
            >
              {myAv?.startsWith('http')
                ? <Box as="img" src={myAv} w="100%" h="100%" objectFit="cover" />
                : myAv || initials}
            </Box>
            <VStack align="start" spacing={0}>
              <Text fontWeight="700" fontSize="15px" color="white" lineHeight="1.2">{currentUser.username}</Text>
              <HStack spacing={1}>
                <Dot color="#2ecc71" />
                <Text fontSize="11px" color="whiteAlpha.500">Online</Text>
              </HStack>
            </VStack>
          </HStack>
          <HStack spacing={2}>
            <IconButton
              icon={<FiUser size={18} />}
              variant="ghost" size="sm" color="whiteAlpha.600"
              _hover={{ color: 'white', bg: 'rgba(255,255,255,0.06)' }}
              onClick={() => navigate('/profile')}
              aria-label="Profile"
            />
            <IconButton
              icon={<FiLogOut size={18} />}
              variant="ghost" size="sm" color="whiteAlpha.500"
              _hover={{ color: '#ff5a5a', bg: 'rgba(255,90,90,0.08)' }}
              onClick={() => { logoutUser(); navigate('/auth'); }}
              aria-label="Sign out"
            />
          </HStack>
        </Flex>
      </Box>

      {/* Tab bar just below header */}
      <Box px={5} py={3} bg="rgba(8,11,20,0.95)" flexShrink={0}>
        <HStack spacing={2} bg="rgba(255,255,255,0.04)" border="1px solid rgba(255,255,255,0.07)" borderRadius="12px" p="3px">
          {[
            { id: 'rooms', icon: FiHash, label: 'Rooms' },
            { id: 'dms', icon: FiMessageSquare, label: 'DMs' },
          ].map(({ id, icon: Icon, label }) => (
            <Flex
              key={id} flex={1} h="36px" borderRadius="9px" cursor="pointer"
              align="center" justify="center" gap={2}
              bg={tab===id ? 'rgba(108,99,255,0.25)' : 'transparent'}
              border={tab===id ? '1px solid rgba(108,99,255,0.35)' : '1px solid transparent'}
              onClick={() => setTab(id)}
              transition="all 0.2s"
              _active={{ opacity: 0.7 }}
            >
              <Icon size={13} color={tab===id ? '#9e9cff' : 'rgba(255,255,255,0.35)'} />
              <Text fontSize="12px" fontWeight={tab===id ? '700' : '500'}
                color={tab===id ? 'brand.300' : 'whiteAlpha.400'}>{label}</Text>
            </Flex>
          ))}
        </HStack>
      </Box>

      {/* Scrollable content */}
      <Box flex={1} overflowY="auto" px={5} pb="max(20px, env(safe-area-inset-bottom) + 10px)"
        css={{ scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' } }}>

        {/* ── ROOMS TAB ── */}
        {tab === 'rooms' && (
          <VStack spacing={4} align="stretch" pt={4}>
            {/* Create / Join */}
            <GlassCard>
              <Label>Create a Room</Label>
              <Button
                w="full" h="44px" borderRadius="12px"
                bg="linear-gradient(135deg, rgba(108,99,255,0.3), rgba(74,67,204,0.3))"
                border="1px solid rgba(108,99,255,0.35)"
                color="brand.300" fontWeight="600" fontSize="14px"
                _hover={{ bg: 'rgba(108,99,255,0.35)' }}
                leftIcon={<FiPlus />}
                onClick={createRoom}
                isDisabled={rooms.length >= MAX_ROOMS}
              >
                {rooms.length >= MAX_ROOMS ? 'Max 3 rooms reached' : 'New Secure Room'}
              </Button>
              <Text fontSize="11px" color="whiteAlpha.300" mt={2} textAlign="center">
                {rooms.length}/{MAX_ROOMS} rooms · 100 members max · 30 days inactivity
              </Text>
            </GlassCard>

            {/* Room List */}
            {loading ? (
              <Flex justify="center" pt={8}><Spinner color="brand.400" /></Flex>
            ) : rooms.length === 0 ? (
              <GlassCard>
                <Flex direction="column" align="center" py={6} gap={2}>
                  <Text fontSize="32px">🔐</Text>
                  <Text fontSize="13px" color="whiteAlpha.400" textAlign="center">
                    No rooms yet.<br />Create one to get started.
                  </Text>
                </Flex>
              </GlassCard>
            ) : (
              <VStack spacing={2}>
                {rooms.map(room => (
                  <GlassCard key={room.key} p={3} cursor="pointer" w="full"
                    _hover={{ borderColor: 'rgba(108,99,255,0.3)', bg: 'rgba(108,99,255,0.06)' }}
                    transition="all 0.15s"
                    onClick={() => navigate(`/room/${room.key}`)}
                  >
                    <Flex align="center" gap={3}>
                      <Box w="38px" h="38px" borderRadius="11px" bg="rgba(108,99,255,0.15)"
                        border="1px solid rgba(108,99,255,0.25)"
                        display="flex" alignItems="center" justifyContent="center" fontSize="18px" flexShrink={0}>
                        🔐
                      </Box>
                      <VStack align="start" spacing={0} flex={1} minW={0}>
                        <Text fontFamily="monospace" fontWeight="700" fontSize="13px"
                          color="brand.300" letterSpacing="0.12em" noOfLines={1}>{room.key}</Text>
                        <HStack spacing={2}>
                          <Dot color={room.members > 0 ? '#2ecc71' : 'rgba(255,255,255,0.2)'} />
                          <Text fontSize="11px" color="whiteAlpha.400">{room.members}/{MAX_MEMBERS} online</Text>
                        </HStack>
                      </VStack>
                      <HStack spacing={1} onClick={e => e.stopPropagation()}>
                        <IconButton
                          icon={copied === room.key ? <Text fontSize="14px">✓</Text> : <FiCopy size={14} />}
                          size="xs" variant="ghost"
                          color={copied === room.key ? '#2ecc71' : 'whiteAlpha.500'}
                          _hover={{ color: 'white', bg: 'rgba(255,255,255,0.06)' }}
                          onClick={() => copyKey(room.key)}
                          aria-label="Copy"
                        />
                        <IconButton
                          icon={<FiTrash2 size={14} />}
                          size="xs" variant="ghost" color="whiteAlpha.400"
                          _hover={{ color: '#ff5a5a', bg: 'rgba(255,90,90,0.08)' }}
                          onClick={() => deleteRoom(room.key)}
                          aria-label="Delete"
                        />
                      </HStack>
                    </Flex>
                  </GlassCard>
                ))}
              </VStack>
            )}

            {/* Join Room */}
            <GlassCard>
              <Label>Join by Key</Label>
              <HStack>
                <Input
                  placeholder="XXXX-XXXX-XXXX"
                  value={joinKey}
                  onChange={e => setJoinKey(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && joinRoom()}
                  fontFamily="monospace" textTransform="uppercase"
                  letterSpacing="0.1em" h="44px"
                />
                <Button
                  h="44px" px={4} borderRadius="12px"
                  bg="rgba(108,99,255,0.25)" border="1px solid rgba(108,99,255,0.35)"
                  color="brand.300" fontWeight="600" fontSize="14px" flexShrink={0}
                  _hover={{ bg: 'rgba(108,99,255,0.35)' }}
                  onClick={joinRoom}
                >Join</Button>
              </HStack>
            </GlassCard>
          </VStack>
        )}

        {/* ── DMs TAB ── */}
        {tab === 'dms' && (
          <VStack spacing={4} align="stretch" pt={4}>
            {/* Search for user */}
            <GlassCard>
              <Label>Find User</Label>
              <HStack>
                <Input
                  placeholder="Exact username..."
                  value={searchQ}
                  onChange={e => setSearchQ(e.target.value.toLowerCase())}
                  onKeyDown={e => e.key === 'Enter' && handleSearch()}
                  h="44px"
                />
                <Button
                  h="44px" px={4} borderRadius="12px" flexShrink={0}
                  bg="rgba(108,99,255,0.25)" border="1px solid rgba(108,99,255,0.35)"
                  color="brand.300" fontWeight="600" fontSize="14px"
                  _hover={{ bg: 'rgba(108,99,255,0.35)' }}
                  onClick={handleSearch} isLoading={searching}
                >
                  <FiSearch size={16} />
                </Button>
              </HStack>

              {searchResult && (
                <Flex mt={3} p={3} bg="rgba(108,99,255,0.1)" borderRadius="12px"
                  border="1px solid rgba(108,99,255,0.2)" align="center" gap={3}>
                  <Box w="36px" h="36px" borderRadius="full" bg="rgba(108,99,255,0.2)"
                    display="flex" alignItems="center" justifyContent="center"
                    fontSize={searchResult.avatar && !searchResult.avatar.startsWith('http') ? '18px' : '14px'}
                    overflow="hidden" flexShrink={0}>
                    {searchResult.avatar?.startsWith('http')
                      ? <Box as="img" src={searchResult.avatar} w="100%" h="100%" objectFit="cover" />
                      : searchResult.avatar || searchResult.username.charAt(0).toUpperCase()}
                  </Box>
                  <Text flex={1} fontWeight="600" fontSize="14px" color="white">{searchResult.username}</Text>
                  <Button
                    size="sm" borderRadius="10px"
                    bg="rgba(108,99,255,0.3)" border="1px solid rgba(108,99,255,0.4)"
                    color="brand.300" fontWeight="600"
                    _hover={{ bg: 'rgba(108,99,255,0.45)' }}
                    onClick={() => startDM(searchResult)}
                    rightIcon={<FiArrowRight size={14} />}
                  >Message</Button>
                </Flex>
              )}
            </GlassCard>

            {/* DM List */}
            <Label>Active DMs</Label>
            {loading ? (
              <Flex justify="center" pt={4}><Spinner color="brand.400" /></Flex>
            ) : dms.length === 0 ? (
              <GlassCard>
                <Flex direction="column" align="center" py={6} gap={2}>
                  <Text fontSize="32px">💬</Text>
                  <Text fontSize="13px" color="whiteAlpha.400" textAlign="center">
                    No DMs yet.<br />Search for a user above.
                  </Text>
                </Flex>
              </GlassCard>
            ) : (
              <VStack spacing={2}>
                {dms.map(dm => (
                  <GlassCard key={dm.key} p={3} cursor="pointer" w="full"
                    _hover={{ borderColor: 'rgba(108,99,255,0.3)', bg: 'rgba(108,99,255,0.06)' }}
                    transition="all 0.15s" onClick={() => navigate(`/room/${dm.key}`)}>
                    <Flex align="center" gap={3}>
                      <Box w="38px" h="38px" borderRadius="full" bg="rgba(108,99,255,0.15)"
                        border="1px solid rgba(108,99,255,0.25)"
                        display="flex" alignItems="center" justifyContent="center"
                        fontSize={dm.avatar && !dm.avatar.startsWith('http') ? '20px' : '14px'}
                        overflow="hidden" flexShrink={0}>
                        {dm.avatar?.startsWith('http')
                          ? <Box as="img" src={dm.avatar} w="100%" h="100%" objectFit="cover" />
                          : dm.avatar || dm.name.charAt(0).toUpperCase()}
                      </Box>
                      <VStack align="start" spacing={0} flex={1} minW={0}>
                        <Text fontWeight="600" fontSize="14px" color="white" noOfLines={1}>{dm.name}</Text>
                        <Text fontSize="11px" color="whiteAlpha.400">Direct Message</Text>
                      </VStack>
                      <IconButton
                        icon={<FiTrash2 size={14} />}
                        size="xs" variant="ghost" color="whiteAlpha.400"
                        _hover={{ color: '#ff5a5a', bg: 'rgba(255,90,90,0.08)' }}
                        onClick={e => { e.stopPropagation(); hideDM(dm.nodeKey); }}
                        aria-label="Hide DM"
                      />
                    </Flex>
                  </GlassCard>
                ))}
              </VStack>
            )}
          </VStack>
        )}
      </Box>
    </Flex>
  );
}
