import React, { useState } from 'react';
import {
  Box, Flex, VStack, HStack, Text, Input, Button,
  IconButton, useToast, SimpleGrid, Spinner
} from '@chakra-ui/react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import imageCompression from 'browser-image-compression';
import { CLOUDINARY_UPLOAD_URL, CLOUDINARY_PRESET } from '../config/firebase';
import { FiCamera } from 'react-icons/fi';

const EMOJI_LIST = [
  "🐶","🐱","🦊","🐼","👽","🤖","👻","💩",
  "🐯","🦁","🐵","🦄","🦉","🐸","🐙","🦖",
  "🧊","🔥","⚡","🌊","🌙","🌈","💎","🎭",
];

export default function Auth() {
  const [mode, setMode] = useState('login'); // 'login' | 'signup' | 'global'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [guestName, setGuestName] = useState('');
  const [avatarEmoji, setAvatarEmoji] = useState('');
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [loading, setLoading] = useState(false);
  const { loginUser, registerUser, loginGuest } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const compressed = await imageCompression(file, { maxSizeMB: 0.09, maxWidthOrHeight: 512, useWebWorker: true });
      setAvatarFile(compressed);
      setAvatarEmoji('');
      setAvatarPreview(URL.createObjectURL(compressed));
    } catch {
      toast({ title: 'Could not compress image', status: 'error', isClosable: true });
    }
  };

  const uploadAvatar = async (file) => {
    const form = new FormData();
    form.append('file', file);
    form.append('upload_preset', CLOUDINARY_PRESET);
    const r = await fetch(CLOUDINARY_UPLOAD_URL, { method: 'POST', body: form });
    const j = await r.json();
    if (j.error) throw new Error(j.error.message);
    return j.secure_url;
  };

  const handleSubmit = async () => {
    if (mode === 'global') {
      if (!guestName || guestName.length < 2) return toast({ title: 'Name too short', status: 'warning', isClosable: true });
      loginGuest(guestName);
      navigate('/global');
      return;
    }

    if (!username || username.length < 2) return toast({ title: 'Username too short', status: 'warning', isClosable: true });
    if (!password || password.length < 4) return toast({ title: 'Password too short (min 4)', status: 'warning', isClosable: true });
    setLoading(true);
    try {
      if (mode === 'login') {
        await loginUser(username, password);
        navigate('/');
      } else {
        let finalAvatar = avatarEmoji || '';
        if (!avatarEmoji && avatarFile) finalAvatar = await uploadAvatar(avatarFile);
        await registerUser(username, password, finalAvatar);
        navigate('/');
      }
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
        position="relative" zIndex={1} overflow="hidden">

        {/* Brand Header */}
        <VStack pt="max(60px, env(safe-area-inset-top) + 40px)" pb={6} px={6} spacing={1}>
          <Text
            fontFamily="'Plus Jakarta Sans', sans-serif"
            fontSize="32px" fontWeight="800"
            color="white" letterSpacing="0.15em"
          >
            SANAD<Text as="span" color="brand.400">CHAT</Text>
          </Text>
          <Text fontSize="12px" color="whiteAlpha.500" letterSpacing="0.08em">
            ENCRYPTED · PRIVATE · EPHEMERAL
          </Text>
        </VStack>

        {/* Tab switcher */}
        <Box mx={6} mb={5} bg="rgba(255,255,255,0.04)"
          border="1px solid rgba(255,255,255,0.07)"
          borderRadius="14px" p="4px">
          <HStack spacing={0}>
            {['login','signup', 'global'].map(m => (
              <Box
                key={m} flex={1} h="40px" borderRadius="11px" cursor="pointer"
                display="flex" alignItems="center" justifyContent="center"
                bg={mode===m ? 'rgba(108,99,255,0.3)' : 'transparent'}
                border={mode===m ? '1px solid rgba(108,99,255,0.4)' : '1px solid transparent'}
                boxShadow={mode===m ? '0 0 12px rgba(108,99,255,0.2)' : 'none'}
                onClick={() => setMode(m)}
                transition="all 0.2s"
              >
                <Text fontSize="13px" fontWeight={mode===m ? '700' : '500'}
                  color={mode===m ? 'brand.300' : 'whiteAlpha.500'}
                  textTransform="capitalize" letterSpacing="0.02em">
                  {m === 'login' ? 'Sign In' : m === 'signup' ? 'Create' : 'Global'}
                </Text>
              </Box>
            ))}
          </HStack>
        </Box>

        {/* Scrollable form body */}
        <Box flex={1} overflowY="auto" px={6}
          css={{ scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' } }}>
          <VStack spacing={4} pb={10}>

            {/* Avatar (signup only) */}
            {mode === 'signup' && (
              <VStack spacing={3} w="full">
                {/* Current selection preview */}
                <Box
                  w="72px" h="72px" borderRadius="full"
                  bg="rgba(108,99,255,0.12)"
                  border="2px dashed rgba(108,99,255,0.4)"
                  display="flex" alignItems="center" justifyContent="center"
                  overflow="hidden" cursor="pointer"
                  onClick={() => document.getElementById('av-upload').click()}
                  position="relative"
                >
                  {avatarPreview
                    ? <Box as="img" src={avatarPreview} w="100%" h="100%" objectFit="cover" />
                    : avatarEmoji
                      ? <Text fontSize="36px">{avatarEmoji}</Text>
                      : <FiCamera color="rgba(255,255,255,0.3)" size={24} />
                  }
                </Box>
                <input id="av-upload" type="file" accept="image/*" hidden onChange={handleFileChange} />
                <Text fontSize="11px" color="whiteAlpha.400">Tap circle to upload photo (auto-compressed to &lt;100kb)</Text>

                {/* Emoji Grid */}
                <SimpleGrid columns={8} spacing="6px" w="full">
                  {EMOJI_LIST.map(e => (
                    <Box
                      key={e} h="36px" borderRadius="10px" cursor="pointer"
                      display="flex" alignItems="center" justifyContent="center"
                      bg={avatarEmoji===e ? 'rgba(108,99,255,0.3)' : 'rgba(255,255,255,0.04)'}
                      border={avatarEmoji===e ? '1.5px solid rgba(108,99,255,0.5)' : '1.5px solid rgba(255,255,255,0.06)'}
                      fontSize="18px"
                      onClick={() => { setAvatarEmoji(e); setAvatarFile(null); setAvatarPreview(''); }}
                      transition="all 0.15s"
                      _active={{ transform: 'scale(0.9)' }}
                    >{e}</Box>
                  ))}
                </SimpleGrid>
              </VStack>
            )}

            {mode === 'global' ? (
              <Box w="full">
                <Text fontSize="11px" fontWeight="600" color="whiteAlpha.500"
                  letterSpacing="0.1em" textTransform="uppercase" mb={2}>Display Name</Text>
                <Input
                  placeholder="Anonymous"
                  value={guestName}
                  onChange={e => setGuestName(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleSubmit()}
                  maxLength={20}
                />
              </Box>
            ) : (
              <>
                {/* Username */}
                <Box w="full">
                  <Text fontSize="11px" fontWeight="600" color="whiteAlpha.500"
                    letterSpacing="0.1em" textTransform="uppercase" mb={2}>Username</Text>
                  <Input
                    placeholder="your_username"
                    value={username}
                    onChange={e => setUsername(e.target.value.toLowerCase())}
                    onKeyDown={e => e.key === 'Enter' && handleSubmit()}
                    maxLength={20} autoCapitalize="none" spellCheck={false}
                  />
                </Box>

                {/* Password */}
                <Box w="full">
                  <Text fontSize="11px" fontWeight="600" color="whiteAlpha.500"
                    letterSpacing="0.1em" textTransform="uppercase" mb={2}>Password</Text>
                  <Input
                    placeholder="••••••••"
                    type="password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleSubmit()}
                  />
                </Box>
              </>
            )}

            {/* Submit */}
            <Button
              w="full" h="52px" borderRadius="14px"
              bg="linear-gradient(135deg, #6c63ff, #4a43cc)"
              color="white" fontWeight="700" fontSize="15px"
              boxShadow="0 4px 20px rgba(108,99,255,0.4)"
              _hover={{ boxShadow: '0 8px 28px rgba(108,99,255,0.55)', transform: 'translateY(-1px)' }}
              _active={{ transform: 'scale(0.98)', opacity: 0.9 }}
              onClick={handleSubmit}
              isDisabled={loading}
              transition="all 0.2s"
              mt={2}
            >
              {loading ? <Spinner size="sm" /> : mode === 'login' ? 'Sign In' : mode === 'signup' ? 'Create Account' : 'Join Global Chat'}
            </Button>

            <Text fontSize="11px" color="whiteAlpha.300" textAlign="center" lineHeight="1.7">
              No email required · Accounts expire after 1 year of inactivity
            </Text>
          </VStack>
        </Box>
      </Flex>
    </Flex>
  );
}
