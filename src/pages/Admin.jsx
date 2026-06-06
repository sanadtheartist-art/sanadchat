import React, { useState, useEffect } from 'react';
import {
  Box, Flex, VStack, HStack, Text, Input, Button,
  IconButton, Tabs, TabList, TabPanels, Tab, TabPanel,
  useToast, Spinner
} from '@chakra-ui/react';
import { useAuth } from '../contexts/AuthContext';
import { ref, get, remove } from 'firebase/database';
import { db } from '../config/firebase';
import { FiTrash2, FiLogOut, FiArrowLeft } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';

export default function Admin() {
  const { adminUser, loginAdmin, logoutAdmin } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [dataLoading, setDataLoading] = useState(false);
  const toast = useToast();
  const navigate = useNavigate();

  useEffect(() => { if (adminUser) loadData(); }, [adminUser]);

  const loadData = async () => {
    setDataLoading(true);
    try {
      const us = await get(ref(db, 'users'));
      const rs = await get(ref(db, 'rooms'));
      setUsers(us.exists() ? Object.entries(us.val()).map(([k,v]) => ({ id: k, ...v })) : []);
      setRooms(rs.exists() ? Object.entries(rs.val()).map(([k,v]) => ({ id: k, ...v })) : []);
    } catch { toast({ title: 'Failed to load', status: 'error' }); }
    finally { setDataLoading(false); }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try { await loginAdmin(email, password); }
    catch (err) { toast({ title: 'Login failed', description: err.message, status: 'error' }); }
    finally { setLoading(false); }
  };

  const deleteUser = async (id) => {
    if (!window.confirm(`Delete user ${id}?`)) return;
    await remove(ref(db, `users/${id}`));
    loadData();
  };

  const deleteRoom = async (id) => {
    if (!window.confirm(`Delete room ${id}?`)) return;
    await remove(ref(db, `rooms/${id}`));
    loadData();
  };

  const GlassCard = ({ children, ...p }) => (
    <Box bg="rgba(255,255,255,0.04)" border="1px solid rgba(255,255,255,0.08)" borderRadius="16px" p={4} {...p}>
      {children}
    </Box>
  );

  if (!adminUser) {
    return (
      <Flex h="100dvh" w="100%" align="center" justify="center" bg="#080b14" px={5}>
        <Box position="absolute" top="-80px" left="50%" transform="translateX(-50%)" w="300px" h="300px"
          borderRadius="full" bg="radial-gradient(circle, rgba(255,90,90,0.1) 0%, transparent 70%)" pointerEvents="none" />
        <Box w="full" maxW="400px" bg="rgba(255,255,255,0.04)" border="1px solid rgba(255,90,90,0.2)"
          borderTop="3px solid #ff5a5a" borderRadius="20px" p={7} position="relative" zIndex={1}>
          <VStack spacing={5} as="form" onSubmit={handleLogin}>
            <VStack spacing={1}>
              <Text fontSize="20px" fontWeight="800" color="white">Admin Access</Text>
              <Text fontSize="12px" color="whiteAlpha.400">Enter admin credentials</Text>
            </VStack>
            <Input placeholder="admin@email.com" type="email" value={email} onChange={e => setEmail(e.target.value)} />
            <Input placeholder="Password" type="password" value={password} onChange={e => setPassword(e.target.value)} />
            <Button w="full" h="48px" type="submit" isLoading={loading}
              bg="linear-gradient(135deg, #ff5a5a, #cc4a4a)"
              color="white" fontWeight="700" borderRadius="14px"
              boxShadow="0 4px 16px rgba(255,90,90,0.3)"
              _hover={{ boxShadow: '0 6px 24px rgba(255,90,90,0.45)' }}>
              Authenticate
            </Button>
            <Button w="full" variant="ghost" color="whiteAlpha.500" onClick={() => navigate('/')}>← Back to App</Button>
          </VStack>
        </Box>
      </Flex>
    );
  }

  return (
    <Flex h="100dvh" w="100%" direction="column" bg="#080b14" overflow="hidden">
      {/* Header */}
      <Box px={4} pt="max(52px, env(safe-area-inset-top) + 10px)" pb={3}
        bg="rgba(8,11,20,0.95)" backdropFilter="blur(20px)"
        borderBottom="1px solid rgba(255,90,90,0.1)" flexShrink={0}>
        <Flex align="center" justify="space-between">
          <HStack gap={3}>
            <IconButton icon={<FiArrowLeft size={20} />} variant="ghost" size="sm"
              color="whiteAlpha.700" _hover={{ color: 'white', bg: 'rgba(255,255,255,0.06)' }}
              borderRadius="10px" onClick={() => navigate('/')} aria-label="Back" />
            <Box>
              <Text fontWeight="800" fontSize="16px" color="white">Admin Panel</Text>
              <Text fontSize="11px" color="rgba(255,90,90,0.7)">{adminUser.email}</Text>
            </Box>
          </HStack>
          <IconButton icon={<FiLogOut size={18} />} variant="ghost" size="sm"
            color="rgba(255,90,90,0.7)" _hover={{ color: '#ff5a5a', bg: 'rgba(255,90,90,0.08)' }}
            borderRadius="10px" onClick={logoutAdmin} aria-label="Sign out admin" />
        </Flex>
      </Box>

      {/* Tabs */}
      <Box flex={1} overflowY="auto" px={4} pt={4} pb="max(20px, env(safe-area-inset-bottom) + 10px)"
        css={{ scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' } }}>
        <Tabs variant="unstyled">
          <TabList mb={4} bg="rgba(255,255,255,0.04)" border="1px solid rgba(255,255,255,0.07)"
            borderRadius="12px" p="3px">
            {[`Users (${users.length})`, `Rooms (${rooms.length})`].map(label => (
              <Tab key={label} flex={1} h="36px" borderRadius="9px" fontSize="13px" fontWeight="600"
                color="whiteAlpha.400" _selected={{ bg: 'rgba(255,90,90,0.2)', color: '#ff8a8a', border: '1px solid rgba(255,90,90,0.3)' }}>
                {label}
              </Tab>
            ))}
          </TabList>
          <TabPanels>
            <TabPanel p={0}>
              {dataLoading ? <Flex justify="center" pt={8}><Spinner color="red.400" /></Flex> : (
                <VStack spacing={2} align="stretch">
                  {users.map(u => (
                    <GlassCard key={u.id}>
                      <Flex align="center" justify="space-between">
                        <VStack align="start" spacing={0}>
                          <Text fontWeight="700" fontSize="14px" color="white">{u.id}</Text>
                          <Text fontSize="11px" color="whiteAlpha.400">
                            Joined {new Date(u.created).toLocaleDateString()}
                          </Text>
                        </VStack>
                        <IconButton icon={<FiTrash2 size={16} />} variant="ghost" size="sm"
                          color="rgba(255,90,90,0.5)" _hover={{ color: '#ff5a5a', bg: 'rgba(255,90,90,0.1)' }}
                          borderRadius="10px" onClick={() => deleteUser(u.id)} aria-label="Delete user" />
                      </Flex>
                    </GlassCard>
                  ))}
                  {users.length === 0 && <Text color="whiteAlpha.400" textAlign="center" pt={4}>No users found.</Text>}
                </VStack>
              )}
            </TabPanel>
            <TabPanel p={0}>
              {dataLoading ? <Flex justify="center" pt={8}><Spinner color="red.400" /></Flex> : (
                <VStack spacing={2} align="stretch">
                  {rooms.map(r => (
                    <GlassCard key={r.id}>
                      <Flex align="center" justify="space-between">
                        <VStack align="start" spacing={0}>
                          <Text fontFamily="monospace" fontWeight="700" fontSize="13px"
                            color="#ff8a8a" letterSpacing="0.1em">{r.id}</Text>
                          <Text fontSize="11px" color="whiteAlpha.400">
                            Creator: {r.creator} · {new Date(r.lastActivity||r.created).toLocaleDateString()}
                          </Text>
                        </VStack>
                        <IconButton icon={<FiTrash2 size={16} />} variant="ghost" size="sm"
                          color="rgba(255,90,90,0.5)" _hover={{ color: '#ff5a5a', bg: 'rgba(255,90,90,0.1)' }}
                          borderRadius="10px" onClick={() => deleteRoom(r.id)} aria-label="Delete room" />
                      </Flex>
                    </GlassCard>
                  ))}
                  {rooms.length === 0 && <Text color="whiteAlpha.400" textAlign="center" pt={4}>No rooms found.</Text>}
                </VStack>
              )}
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Box>
    </Flex>
  );
}
