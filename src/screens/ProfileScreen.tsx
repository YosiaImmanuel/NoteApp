import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { CustomButton } from '../components/CustomButton';
import { CustomInput } from '../components/CustomInput';
import { ProfileScreenProps } from '../navigation/types';
import { getAvatarUrl, uploadAvatar } from '../services/avatar';
import { supabase } from '../services/supabase';
import { showAlert } from '../utils/showAlert';

export const ProfileScreen: React.FC<ProfileScreenProps> = () => {
  const [email, setEmail] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    const getUserData = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        setEmail(user.email || 'N/A');
        setAvatarUrl(getAvatarUrl(user.user_metadata?.avatar_path));
      }
    };

    getUserData();
  }, []);

  const handlePickAvatar = async () => {
    if (Platform.OS !== 'web') {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        showAlert(
          'Izin Ditolak',
          'Akses galeri diperlukan untuk memilih foto profil.'
        );
        return;
      }
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });

    if (result.canceled || !result.assets[0]) return;

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      showAlert('Gagal', 'Sesi login tidak ditemukan. Silakan login ulang.');
      return;
    }

    setUploading(true);
    const { path, error } = await uploadAvatar(user.id, result.assets[0]);
    setUploading(false);

    if (error) {
      showAlert('Gagal Upload Foto', error);
      return;
    }

    const { error: updateError } = await supabase.auth.updateUser({
      data: { avatar_path: path },
    });

    if (updateError) {
      showAlert('Gagal Simpan Foto', updateError.message);
      return;
    }

    setAvatarUrl(getAvatarUrl(path));
    showAlert('Berhasil', 'Foto profil berhasil diperbarui.');
  };

  const handleLogout = async () => {
    setLoading(true);
    const { error } = await supabase.auth.signOut();
    setLoading(false);

    if (error) {
      Alert.alert('Gagal Logout', error.message);
    }
  };

  const handleChangePassword = async () => {
    if (!newPassword) {
      Alert.alert('Lengkapi Data', 'Password baru harus diisi');
      return;
    }
    if (newPassword.length < 6) {
      Alert.alert('Password Lemah', 'Password minimal 6 karakter');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Password Tidak Cocok', 'Konfirmasi password tidak sama');
      return;
    }

    setChangingPassword(true);
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });
    setChangingPassword(false);

    if (error) {
      Alert.alert('Gagal Ganti Password', error.message);
      return;
    }

    Alert.alert('Berhasil', 'Password berhasil diubah');
    setNewPassword('');
    setConfirmPassword('');
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <View style={styles.avatarWrapper}>
          <TouchableOpacity
            style={styles.avatarContainer}
            onPress={handlePickAvatar}
            activeOpacity={0.8}
            disabled={uploading}
          >
            {avatarUrl ? (
              <Image source={{ uri: avatarUrl }} style={styles.avatarImage} />
            ) : (
              <Text style={styles.avatarText}>
                {email ? email.charAt(0).toUpperCase() : 'U'}
              </Text>
            )}
            {uploading && (
              <View style={styles.avatarLoading}>
                <ActivityIndicator size="small" color="#ffffff" />
              </View>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.avatarBadge}
            onPress={handlePickAvatar}
            activeOpacity={0.7}
            disabled={uploading}
          >
            {!uploading && (
              <Ionicons name="pencil" size={14} color="#4f46e5" />
            )}
          </TouchableOpacity>
        </View>

        <Text style={styles.avatarHint}>Ketuk untuk mengganti foto profil</Text>

        <Text style={styles.title}>Profil Pengguna</Text>

        <View style={styles.infoRow}>
          <Text style={styles.label}>Email:</Text>
          <Text style={styles.value}>{email || 'Memuat...'}</Text>
        </View>

        <View style={styles.divider} />

        <Text style={styles.sectionTitle}>Ganti Password</Text>
        <CustomInput
          label="Password Baru"
          placeholder="Masukkan password baru"
          secureTextEntry
          value={newPassword}
          onChangeText={setNewPassword}
        />
        <CustomInput
          label="Konfirmasi Password"
          placeholder="Ulangi password baru"
          secureTextEntry
          value={confirmPassword}
          onChangeText={setConfirmPassword}
        />
        <CustomButton
          title="Simpan Password"
          onPress={handleChangePassword}
          loading={changingPassword}
        />

        <CustomButton
          title="Keluar"
          variant="danger"
          onPress={handleLogout}
          loading={loading}
          style={styles.logoutBtn}
        />
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: '#f8fafc',
    padding: 20,
    justifyContent: 'center',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 4,
  },
  avatarWrapper: {
    width: 80,
    height: 80,
    marginBottom: 8,
  },
  avatarContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#4f46e5',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  avatarText: {
    color: '#ffffff',
    fontSize: 36,
    fontWeight: '800',
  },
  avatarLoading: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarBadge: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#ffffff',
    borderWidth: 2,
    borderColor: '#4f46e5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarHint: {
    fontSize: 13,
    color: '#6b7280',
    marginBottom: 16,
    textAlign: 'center',
    width: '100%',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 24,
  },
  infoRow: {
    width: '100%',
    backgroundColor: '#f9fafb',
    padding: 14,
    borderRadius: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#f3f4f6',
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  value: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
  },
  divider: {
    width: '100%',
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#e5e7eb',
    marginVertical: 16,
  },
  sectionTitle: {
    width: '100%',
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 12,
  },
  logoutBtn: {
    marginTop: 16,
  },
});
