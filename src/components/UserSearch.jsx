import React, { useState } from 'react';
import { Box, Input, VStack, Text, HStack, Avatar, Button, useToast } from '@chakra-ui/react';
import { ref, get, set } from 'firebase/database';
import { db } from '../config/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';

const UserSearch = () => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const { currentUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!query) return;
    setLoading(true);
    try {
      const q = query.toLowerCase();
      // In a real large app we'd use Firestore or a search index. 
      // For RTDB with a small userbase, we might just query the node directly.
      const userRef = ref(db, `users/${q}`);
      const snap = await get(userRef);
      if (snap.exists() && q !== currentUser.username) {
        setResults([{ username: q, ...snap.val() }]);
      } else {
        setResults([]);
      }
    } catch (err) {
      toast({ title: 'Error searching', status: 'error', isClosable: true });
    } finally {
      setLoading(false);
    }
  };

  const startDM = async (targetUser) => {
    try {
      const tNameStr = targetUser.username.toLowerCase();
      const dmKey = "dm_" + [currentUser.username, tNameStr].sort().join("_");
      
      // Save for current user
      await set(ref(db, `users/${currentUser.username}/dms/${tNameStr}`), {
        name: targetUser.username,
        avatar: targetUser.avatar || null,
        key: dmKey,
        ts: Date.now()
      });
      
      // Save for target user
      await set(ref(db, `users/${tNameStr}/dms/${currentUser.username}`), {
        name: currentUser.username,
        avatar: currentUser.avatar || null,
        key: dmKey,
        ts: Date.now()
      });
      
      navigate(`/room/${dmKey}`);
    } catch (err) {
      toast({ title: 'Failed to start DM', status: 'error' });
    }
  };

  return (
    <Box w="full" bg="gray.800" p={4} borderRadius="md" mt={4}>
      <Text fontSize="sm" fontWeight="bold" mb={2} color="gray.400">FIND USER FOR DIRECT MESSAGE</Text>
      <form onSubmit={handleSearch}>
        <HStack>
          <Input 
            placeholder="Search exactly by username..." 
            value={query} 
            onChange={e => setQuery(e.target.value)} 
            bg="gray.700" 
            border="none"
          />
          <Button type="submit" isLoading={loading} colorScheme="brand">Search</Button>
        </HStack>
      </form>
      
      {results.length > 0 && (
        <VStack mt={4} align="stretch">
          {results.map(user => (
            <HStack key={user.username} p={2} bg="gray.700" borderRadius="md" justify="space-between">
              <HStack>
                <Avatar size="sm" src={user.avatar?.startsWith('http') ? user.avatar : undefined} name={user.username} />
                <Text fontWeight="bold">{user.username}</Text>
              </HStack>
              <Button size="sm" onClick={() => startDM(user)} colorScheme="brand" variant="outline">
                Message
              </Button>
            </HStack>
          ))}
        </VStack>
      )}
      {results.length === 0 && query && !loading && (
        <Text mt={2} fontSize="sm" color="gray.500">No exact match found.</Text>
      )}
    </Box>
  );
};

export default UserSearch;
