import React, { useState } from 'react';
import {
  Box, Flex, VStack, HStack, Text, Input, Button,
  useToast, Spinner
} from '@chakra-ui/react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export default function Auth() {
  const [guestName, setGuestName] = useState('');
  const [loading, setLoading] = useState(false);
  const { loginGuest } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const handleSubmit = async () => {
    if (!guestName || guestName.length < 2) {
      return toast({ title: 'Name too short (min 2 chars)', status: 'warning', isClosable: true });
    }
    setLoading(true);
    try {
      loginGuest(guestName);
      navigate('/');
    } catch (err) {
      toast({ title: err.message, status: 'error', isClosable: true });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Flex
      h="100dvh" w="100%" direction="column" align="center"
      bg="linear-gradient(180deg, #080b14 0%, #0d1020 100%)"
      overflow="hidden" position="relative"
    >
      {/* Background glow orbs */}
      <Box position="absolute" top="-100px" left="50%" transform="translateX(-50%)"
        w="400px" h="400px" borderRadius="full"
        bg="radial-gradient(circle, rgba(108,99,255,0.15) 0%, transparent 70%)"
        pointerEvents="none" zIndex={0} />

      <Flex direction="column" w="100%" maxW="420px" h="100dvh"
        position="relative" zIndex={1} overflow="hidden" justify="center">

        {/* Brand Header */}
        <VStack spacing={4} px={6} mb={8}>
          <Box
            w="60px" h="60px" borderRadius="16px"
            bg="rgba(108,99,255,0.2)" border="2px solid rgba(108,99,255,0.4)"
            display="flex" alignItems="center" justifyContent="center" 
            fontSize="32px" fontWeight="bold"
          >
            🌍
          </Box>
          <VStack spacing={2}>
            <Text
              fontFamily="'Plus Jakarta Sans', sans-serif"
              fontSize="32px" fontWeight="800"
              color="white" letterSpacing="0.15em"
            >
              SANAD<Text as="span" color="brand.400">CHAT</Text>
            </Text>
            <Text fontSize="12px" color="whiteAlpha.500" letterSpacing="0.08em">
              GLOBAL CHAT · NO SIGNUP NEEDED
            </Text>
          </VStack>
        </VStack>

        {/* Form */}
        <VStack spacing={5} px={6}>
          <VStack spacing={3} w="full">
            <Text fontSize="11px" fontWeight="600" color="whiteAlpha.500"
              letterSpacing="0.1em" textTransform="uppercase">Your Name</Text>
            <Input
              placeholder="Enter your name…"
              value={guestName}
              onChange={e => setGuestName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSubmit()}
              maxLength={30}
              size="lg"
              bg="rgba(255,255,255,0.06)"
              border="1.5px solid rgba(255,255,255,0.09)"
              _focus={{
                borderColor: 'rgba(108,99,255,0.5)',
                boxShadow: '0 0 0 3px rgba(108,99,255,0.12)'
              }}
              _placeholder={{ color: 'rgba(255,255,255,0.25)' }}
            />
          </VStack>

          <Button
            w="full" h="52px" borderRadius="14px"
            bg="linear-gradient(135deg, #6c63ff, #4a43cc)"
            color="white" fontWeight="700" fontSize="15px"
            boxShadow="0 4px 20px rgba(108,99,255,0.4)"
            _hover={{ boxShadow: '0 8px 28px rgba(108,99,255,0.55)', transform: 'translateY(-1px)' }}
            _active={{ transform: 'scale(0.98)', opacity: 0.9 }}
            onClick={handleSubmit}
            isDisabled={loading || guestName.length < 2}
            transition="all 0.2s"
          >
            {loading ? <Spinner size="sm" color="white" /> : 'Join Global Chat'}
          </Button>

          <Text fontSize="12px" color="whiteAlpha.400" textAlign="center" lineHeight="1.7">
            No email, no password. Just enter your name and start chatting!
          </Text>
        </VStack>
      </Flex>
    </Flex>
  );
}

