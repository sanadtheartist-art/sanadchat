import React, { useEffect, useState } from 'react';
import { Box, Flex, VStack, HStack, Text, IconButton, Divider } from '@chakra-ui/react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { ref, get } from 'firebase/database';
import { db } from '../config/firebase';
import { FiArrowLeft, FiHash, FiMessageSquare, FiClock } from 'react-icons/fi';

export default function Profile() {
  const { currentUser, logoutUser } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState({ rooms: 0, dms: 0 });

  useEffect(() => {
    if (!currentUser) { navigate('/auth'); return; }
    const fetchStats = async () => {
      const rs = await get(ref(db, `users/${currentUser.username}/rooms`));
      const ds = await get(ref(db, `users/${currentUser.username}/dms`));
      setStats({
        rooms: rs.exists() ? Object.keys(rs.val()).length : 0,
        dms: ds.exists() ? Object.keys(ds.val()).length : 0,
      });
    };
    fetchStats();
  }, [currentUser, navigate]);

  if (!currentUser) return null;
  const myAv = currentUser.avatar;
  const initials = currentUser.username.charAt(0).toUpperCase();
  const daysSinceCreated = Math.floor((Date.now() - (currentUser.created || Date.now())) / (24*3600*1000));

  return (
    <Flex h="100dvh" w="100%" direction="column" bg="#080b14" overflow="hidden">
      {/* Glow */}
      <Box position="absolute" top="-80px" left="50%" transform="translateX(-50%)" w="400px" h="400px"
        borderRadius="full" bg="radial-gradient(circle, rgba(108,99,255,0.1) 0%, transparent 70%)" pointerEvents="none" />

      {/* Header */}
      <Box px={4} pt="max(52px, env(safe-area-inset-top) + 10px)" pb={3}
        bg="rgba(8,11,20,0.95)" backdropFilter="blur(20px)"
        borderBottom="1px solid rgba(255,255,255,0.05)" flexShrink={0}>
        <Flex align="center" gap={3}>
          <IconButton
            icon={<FiArrowLeft size={20} />} variant="ghost" size="sm"
            color="whiteAlpha.700" _hover={{ color: 'white', bg: 'rgba(255,255,255,0.06)' }}
            borderRadius="10px" onClick={() => navigate('/')} aria-label="Back"
          />
          <Text fontWeight="700" fontSize="16px" color="white">Profile</Text>
        </Flex>
      </Box>

      {/* Content */}
      <Box flex={1} overflowY="auto" px={5} pb="max(20px, env(safe-area-inset-bottom) + 10px)"
        css={{ scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' } }}>
        <VStack spacing={4} align="stretch" pt={6}>

          {/* Avatar card */}
          <Box bg="rgba(255,255,255,0.04)" border="1px solid rgba(255,255,255,0.08)"
            borderRadius="24px" p={6} textAlign="center">
            <Box
              w="80px" h="80px" borderRadius="full" mx="auto" mb={4}
              bg={myAv && !myAv.startsWith('http') ? 'transparent' : 'rgba(108,99,255,0.2)'}
              border="2px solid rgba(108,99,255,0.4)"
              boxShadow="0 0 24px rgba(108,99,255,0.3)"
              display="flex" alignItems="center" justifyContent="center"
              fontSize={myAv && !myAv.startsWith('http') ? '40px' : '26px'}
              overflow="hidden"
            >
              {myAv?.startsWith('http')
                ? <Box as="img" src={myAv} w="100%" h="100%" objectFit="cover" />
                : myAv || initials}
            </Box>
            <Text fontWeight="800" fontSize="22px" color="white">{currentUser.username}</Text>
            <Text fontSize="12px" color="whiteAlpha.400" mt={1} letterSpacing="0.08em">
              MEMBER FOR {daysSinceCreated} DAYS
            </Text>
          </Box>

          {/* Stats */}
          <Box bg="rgba(255,255,255,0.04)" border="1px solid rgba(255,255,255,0.08)" borderRadius="20px" overflow="hidden">
            <HStack>
              <VStack flex={1} py={5} spacing={1}>
                <Text fontSize="28px" fontWeight="800" color="white"
                  bgGradient="linear(to-r, brand.300, brand.500)" bgClip="text">
                  {stats.rooms}
                </Text>
                <HStack spacing={1}><FiHash size={12} color="rgba(255,255,255,0.4)" /><Text fontSize="12px" color="whiteAlpha.400">Rooms</Text></HStack>
              </VStack>
              <Box w="1px" h="50px" bg="rgba(255,255,255,0.07)" />
              <VStack flex={1} py={5} spacing={1}>
                <Text fontSize="28px" fontWeight="800"
                  bgGradient="linear(to-r, brand.300, brand.500)" bgClip="text">
                  {stats.dms}
                </Text>
                <HStack spacing={1}><FiMessageSquare size={12} color="rgba(255,255,255,0.4)" /><Text fontSize="12px" color="whiteAlpha.400">DMs</Text></HStack>
              </VStack>
            </HStack>
          </Box>

          {/* Info list */}
          <Box bg="rgba(255,255,255,0.04)" border="1px solid rgba(255,255,255,0.08)" borderRadius="20px" overflow="hidden">
            {[
              { label: 'Joined', value: new Date(currentUser.created || Date.now()).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) },
              { label: 'Account expires', value: '1 year of inactivity' },
              { label: 'Msg TTL', value: '24 hours' },
              { label: 'Room TTL', value: '30 days inactivity' },
            ].map((item, i, arr) => (
              <Box key={item.label}>
                <Flex px={5} py={4} justify="space-between" align="center">
                  <Text fontSize="13px" color="whiteAlpha.500">{item.label}</Text>
                  <Text fontSize="13px" fontWeight="600" color="white">{item.value}</Text>
                </Flex>
                {i < arr.length-1 && <Box h="1px" bg="rgba(255,255,255,0.05)" />}
              </Box>
            ))}
          </Box>

          {/* Sign out */}
          <Box
            bg="rgba(255,90,90,0.06)" border="1px solid rgba(255,90,90,0.15)"
            borderRadius="16px" p={4} cursor="pointer" textAlign="center"
            onClick={() => { logoutUser(); navigate('/auth'); }}
            _hover={{ bg: 'rgba(255,90,90,0.1)' }}
            transition="all 0.2s" _active={{ opacity: 0.7 }}
          >
            <Text fontSize="14px" fontWeight="600" color="#ff5a5a">Sign Out</Text>
          </Box>

        </VStack>
      </Box>
    </Flex>
  );
}
