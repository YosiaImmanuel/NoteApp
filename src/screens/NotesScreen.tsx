import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { CustomButton } from '../components/CustomButton';
import { NotesScreenProps } from '../navigation/types';
import { getAvatarUrl } from '../services/avatar';
import { supabase } from '../services/supabase';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface Note {
  id: string;
  title: string;
  content: string;
  date: string;
  created_at: string;
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

export const NotesScreen: React.FC<NotesScreenProps> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [userId, setUserId] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [loadingNotes, setLoadingNotes] = useState(true);

  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [saving, setSaving] = useState(false);

  const [menuVisible, setMenuVisible] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');

  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [deletingNoteId, setDeletingNoteId] = useState<string | null>(null);

  const fetchNotes = async (uid: string) => {
    setLoadingNotes(true);
    const { data, error } = await supabase
      .from('notes')
      .select('id, title, content, created_at')
      .eq('user_id', uid)
      .order('created_at', { ascending: false });

    setLoadingNotes(false);

    if (error) {
      Alert.alert('Gagal Memuat Catatan', error.message);
      return;
    }

    setNotes(
      (data || []).map((n) => ({
        id: n.id,
        title: n.title,
        content: n.content,
        created_at: n.created_at,
        date: formatDate(n.created_at),
      }))
    );
  };

  useEffect(() => {
    const getUserData = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        setEmail(user.email || '');
        setUserId(user.id);
        fetchNotes(user.id);
      }
    };
    getUserData();
  }, []);

  useFocusEffect(
    useCallback(() => {
      const loadAvatar = async () => {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          setAvatarUrl(getAvatarUrl(user.user_metadata?.avatar_path));
        }
      };
      loadAvatar();
    }, [])
  );

  // ----- Logout logic (reused from ProfileScreen) -----
  const handleLogout = async () => {
    setMenuVisible(false);
    setLoggingOut(true);
    const { error } = await supabase.auth.signOut();
    setLoggingOut(false);

    if (error) {
      Alert.alert('Gagal Logout', error.message);
    }
  };

  const handleGoToProfile = () => {
    setMenuVisible(false);
    navigation.navigate('Profile');
  };

  // ----- Notes CRUD (persisted to Supabase 'notes' table) -----
  const handleSaveNote = async () => {
    if (!newTitle.trim() || !newContent.trim()) {
      Alert.alert('Lengkapi Data', 'Judul dan isi catatan harus diisi');
      return;
    }
    if (!userId) return;

    setSaving(true);
    const { data, error } = await supabase
      .from('notes')
      .insert({
        user_id: userId,
        title: newTitle.trim(),
        content: newContent.trim(),
      })
      .select('id, title, content, created_at')
      .single();
    setSaving(false);

    if (error) {
      Alert.alert('Gagal Menyimpan', error.message);
      return;
    }

    setNotes((prev) => [
      {
        id: data.id,
        title: data.title,
        content: data.content,
        created_at: data.created_at,
        date: formatDate(data.created_at),
      },
      ...prev,
    ]);
    setNewTitle('');
    setNewContent('');
  };

  const openEditModal = (note: Note) => {
    setEditingNote(note);
    setEditTitle(note.title);
    setEditContent(note.content);
    setEditModalVisible(true);
  };

  const handleSaveEdit = async () => {
    if (!editingNote) return;
    if (!editTitle.trim() || !editContent.trim()) {
      Alert.alert('Lengkapi Data', 'Judul dan isi catatan harus diisi');
      return;
    }

    const { error } = await supabase
      .from('notes')
      .update({
        title: editTitle.trim(),
        content: editContent.trim(),
      })
      .eq('id', editingNote.id);

    if (error) {
      Alert.alert('Gagal Menyimpan Perubahan', error.message);
      return;
    }

    setNotes((prev) =>
      prev.map((n) =>
        n.id === editingNote.id
          ? { ...n, title: editTitle.trim(), content: editContent.trim() }
          : n
      )
    );
    setEditModalVisible(false);
    setEditingNote(null);
  };

  const openDeleteModal = (id: string) => {
    setDeletingNoteId(id);
    setDeleteModalVisible(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingNoteId) return;

    const { error } = await supabase
      .from('notes')
      .delete()
      .eq('id', deletingNoteId);

    if (error) {
      Alert.alert('Gagal Menghapus', error.message);
      setDeleteModalVisible(false);
      setDeletingNoteId(null);
      return;
    }

    setNotes((prev) => prev.filter((n) => n.id !== deletingNoteId));
    setDeleteModalVisible(false);
    setDeletingNoteId(null);
  };

  const renderNote = ({ item }: { item: Note }) => (
    <View style={styles.noteCard}>
      <Text style={styles.noteTitle}>{item.title}</Text>
      <Text style={styles.noteContent} numberOfLines={2}>
        {item.content}
      </Text>
      <View style={styles.noteFooter}>
        <Text style={styles.noteDate}>{item.date}</Text>
        <View style={styles.noteActions}>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => openEditModal(item)}
          >
            <Ionicons name="create-outline" size={16} color="#777587" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => openDeleteModal(item.id)}
          >
            <Ionicons name="trash-outline" size={16} color="#777587" />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  return (
    <View style={styles.screen}>
      {/* Top App Bar */}
      <View
        style={[
          styles.header,
          { paddingTop: insets.top, height: 64 + insets.top },
        ]}
      >
        <View style={styles.headerLeft}>
          <View style={styles.avatar}>
            {avatarUrl ? (
              <Image source={{ uri: avatarUrl }} style={styles.avatarImage} />
            ) : (
              <Text style={styles.avatarText}>
                {email ? email.charAt(0).toUpperCase() : 'U'}
              </Text>
            )}
          </View>
          <View>
            <Text style={styles.helloText}>Hello,</Text>
            <Text style={styles.emailText} numberOfLines={1}>
              {email || 'Memuat...'}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.settingsBtn}
          onPress={() => setMenuVisible(true)}
        >
          <Ionicons name="settings-outline" size={22} color="#4f46e5" />
        </TouchableOpacity>
      </View>

      {/* Settings Dropdown */}
      <Modal
        visible={menuVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuVisible(false)}
      >
        <Pressable
          style={styles.dropdownOverlay}
          onPress={() => setMenuVisible(false)}
        >
          <View style={styles.dropdownMenu}>
            <TouchableOpacity
              style={styles.dropdownItem}
              onPress={handleGoToProfile}
            >
              <Ionicons name="person-outline" size={16} color="#777587" />
              <Text style={styles.dropdownItemText}>Profile</Text>
            </TouchableOpacity>
            <View style={styles.dropdownDivider} />
            <TouchableOpacity
              style={styles.dropdownItem}
              onPress={handleLogout}
              disabled={loggingOut}
            >
              <Ionicons
                name="log-out-outline"
                size={16}
                color="#777587"
              />
              <Text style={[styles.dropdownItemText, styles.logoutText]}>
                {loggingOut ? 'Logging out...' : 'Log Out'}
              </Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Modal>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          {/* Quick Add Section */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Tambah Catatan</Text>
            <TextInput
              style={styles.input}
              placeholder="Judul Catatan"
              placeholderTextColor="#9ca3af"
              value={newTitle}
              onChangeText={setNewTitle}
            />
            <TextInput
              style={[styles.input, styles.textarea]}
              placeholder="Isi Catatan"
              placeholderTextColor="#9ca3af"
              value={newContent}
              onChangeText={setNewContent}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
            <CustomButton
              title="Save Note"
              onPress={handleSaveNote}
              loading={saving}
              style={styles.saveBtn}
            />
          </View>

          {/* Notes List Section */}
          <View style={styles.listSection}>
            <Text style={styles.sectionTitle}>Catatan Anda</Text>
            {loadingNotes ? (
              <Text style={styles.emptyText}>Memuat catatan...</Text>
            ) : notes.length === 0 ? (
              <Text style={styles.emptyText}>Belum ada catatan.</Text>
            ) : (
              <FlatList
                data={notes}
                keyExtractor={(item) => item.id}
                renderItem={renderNote}
                scrollEnabled={false}
                contentContainerStyle={{ gap: 16 }}
              />
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Edit Modal */}
      <Modal
        visible={editModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setEditModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.sectionTitle}>Edit Catatan</Text>
            <TextInput
              style={styles.input}
              placeholder="Judul Catatan"
              placeholderTextColor="#9ca3af"
              value={editTitle}
              onChangeText={setEditTitle}
            />
            <TextInput
              style={[styles.input, styles.textarea]}
              placeholder="Isi Catatan"
              placeholderTextColor="#9ca3af"
              value={editContent}
              onChangeText={setEditContent}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnSecondary]}
                onPress={() => setEditModalVisible(false)}
              >
                <Text style={styles.modalBtnSecondaryText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnPrimary]}
                onPress={handleSaveEdit}
              >
                <Text style={styles.modalBtnPrimaryText}>
                  Simpan Perubahan
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        visible={deleteModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDeleteModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCardSmall}>
            <Ionicons name="warning" size={32} color="#ba1a1a" />
            <Text style={styles.sectionTitle}>Hapus Catatan?</Text>
            <Text style={styles.deleteSubtext}>
              Tindakan ini tidak dapat dibatalkan.
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnSecondary]}
                onPress={() => setDeleteModalVisible(false)}
              >
                <Text style={styles.modalBtnSecondaryText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnDanger]}
                onPress={handleConfirmDelete}
              >
                <Text style={styles.modalBtnDangerText}>Hapus</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#f7f9fb',
  },
  header: {
    height: 64,
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e5e7eb',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    maxWidth: 110,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#4f46e5',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  avatarText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  helloText: {
    fontSize: 12,
    color: '#6b7280',
  },
  emailText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#191c1e',
  },
  headerTitle: {
    position: 'absolute',
    left: 0,
    right: 0,
    textAlign: 'center',
    fontSize: 22,
    fontWeight: '700',
    color: '#4f46e5',
  },
  settingsBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropdownOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.15)',
  },
  dropdownMenu: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 90 : 70,
    right: 16,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingVertical: 6,
    width: 180,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 6,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  dropdownItemText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#191c1e',
  },
  logoutText: {
    color: '#ba1a1a',
  },
  dropdownDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#e5e7eb',
    marginHorizontal: 8,
  },
  content: {
    padding: 20,
    gap: 32,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#191c1e',
  },
  input: {
    borderWidth: 1,
    borderColor: '#c7c4d8',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: '#191c1e',
    backgroundColor: '#ffffff',
  },
  textarea: {
    height: 100,
  },
  saveBtn: {
    marginTop: 4,
  },
  listSection: {
    gap: 12,
  },
  emptyText: {
    fontSize: 14,
    color: '#777587',
    textAlign: 'center',
    paddingVertical: 24,
  },
  noteCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  noteTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#191c1e',
  },
  noteContent: {
    fontSize: 14,
    color: '#464555',
    lineHeight: 20,
  },
  noteFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#e6e8ea',
  },
  noteDate: {
    fontSize: 12,
    color: '#777587',
  },
  noteActions: {
    flexDirection: 'row',
    gap: 8,
  },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    gap: 12,
  },
  modalCardSmall: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    gap: 6,
  },
  deleteSubtext: {
    fontSize: 14,
    color: '#464555',
    textAlign: 'center',
    marginBottom: 8,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
    width: '100%',
  },
  modalBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBtnPrimary: {
    backgroundColor: '#4f46e5',
  },
  modalBtnPrimaryText: {
    color: '#ffffff',
    fontWeight: '600',
    fontSize: 14,
  },
  modalBtnSecondary: {
    backgroundColor: '#eceef0',
  },
  modalBtnSecondaryText: {
    color: '#464555',
    fontWeight: '600',
    fontSize: 14,
  },
  modalBtnDanger: {
    backgroundColor: '#ba1a1a',
  },
  modalBtnDangerText: {
    color: '#ffffff',
    fontWeight: '600',
    fontSize: 14,
  },
});