import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Colors } from '@/constants/Colors';
import { Layout } from '@/constants/Layout';
import { supabase } from '@/lib/supabase';
import { Ionicons } from '@expo/vector-icons';

const GENRES = ['Afrobeats', 'Amapiano', 'Trap', 'Drill', 'R&B', 'Boom Bap', 'Phonk'];
const MOODS = ['Dark', 'Sad', 'Aggressive', 'Chill', 'Ethereal', 'Uplifting'];

interface License {
  id: string;
  type: string;
  name: string;
  price: number;
  files: string[];
  streamingLimit: string;
  distributionLimit: string;
  isNegotiable: boolean;
  contract: string;
  commercialRights: string;
  version: number;
}

const boilerplate = (title: string, terms: string) => `${title.toUpperCase()} LICENSE AGREEMENT

HITXLAB BEAT MARKETPLACE – BEAT LICENSE AGREEMENT

This Agreement takes effect when the Licensee purchases the Beat from the Producer's website. By completing the purchase, the Licensee agrees to these terms.

1. LICENSE GRANTED
The Producer grants the Licensee a non-exclusive, non-transferable license to use the Beat under this Agreement. The Licensee may use the Beat to create and release new songs and other permitted works.

2. FILES AND PERMITTED USE
${terms}

3. COMPOSITION AND PUBLISHING SHARES
The Producer and Licensee agree that the Producer is a contributor to the musical composition embodied in the Beat and any song created using it. Unless all contributors agree otherwise in a written split sheet, the composition and publishing ownership will be divided equally among all contributors.

4. PRODUCER CREDIT
The Licensee will credit the Producer as "Prod. by [Producer Name]" where reasonably possible.

5. OWNERSHIP
The Producer retains ownership of the Beat. This Agreement grants a license; it does not transfer ownership.

6. RESTRICTIONS
The Licensee may not sell, sublicense, or redistribute the Beat or stems as standalone files.

7. GOVERNING LAW
This Agreement is governed by the laws of Nigeria.`;

const createDefaultLicenses = (basePrice: number = 25000): License[] => [
  {
    id: 'lic-basic',
    type: 'basic',
    name: 'Basic',
    price: basePrice,
    files: ['MP3'],
    streamingLimit: '50,000 audio streams',
    distributionLimit: '2,500 copies',
    isNegotiable: false,
    version: 1,
    commercialRights: 'Non-profit use only',
    contract: boilerplate(
      'Basic',
      'MP3 file only. Up to 50,000 audio streams across all platforms combined. Distribution of up to 2,500 physical or digital copies.'
    ),
  },
  {
    id: 'lic-pro',
    type: 'professional',
    name: 'Professional',
    price: basePrice * 2,
    files: ['MP3', 'WAV'],
    streamingLimit: '250,000 audio streams',
    distributionLimit: '10,000 copies',
    isNegotiable: false,
    version: 1,
    commercialRights: 'Commercial use permitted',
    contract: boilerplate(
      'Professional',
      'MP3 and WAV (untagged) files. Up to 250,000 audio streams across all platforms. Distribution of up to 10,000 physical or digital copies.'
    ),
  },
  {
    id: 'lic-unlim',
    type: 'unlimited',
    name: 'Unlimited',
    price: Math.round(basePrice * 4.8),
    files: ['MP3', 'WAV', 'STEMS'],
    streamingLimit: 'Unlimited streams',
    distributionLimit: 'Unlimited copies',
    isNegotiable: false,
    version: 1,
    commercialRights: 'Full commercial rights',
    contract: boilerplate(
      'Unlimited',
      'MP3, WAV, and Track Stems (ZIP). Unlimited audio streams and unlimited distribution.'
    ),
  },
  {
    id: 'lic-excl',
    type: 'exclusive',
    name: 'Exclusive',
    price: Math.round(basePrice * 14),
    files: ['MP3', 'WAV', 'STEMS'],
    streamingLimit: 'Unlimited streams',
    distributionLimit: 'Unlimited copies',
    isNegotiable: true,
    version: 1,
    commercialRights: 'Exclusive ownership transfer',
    contract: boilerplate(
      'Exclusive',
      'Full transfer of master rights. Beat is removed from the marketplace upon purchase. Buyer receives MP3, WAV and Track Stems.'
    ),
  },
];

interface UploadBeatScreenProps {
  userId: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function UploadBeatScreen({ userId, onClose, onSuccess }: UploadBeatScreenProps) {
  const [step, setStep] = useState(0);
  const [uploading, setUploading] = useState(false);

  // Form fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [genre, setGenre] = useState(GENRES[0]);
  const [mood, setMood] = useState(MOODS[0]);
  const [bpm, setBpm] = useState('140');
  const [tags, setTags] = useState('');

  // Licensing - default licenses with ability to edit
  const [licenses, setLicenses] = useState<License[]>(createDefaultLicenses(25000));
  const [editingLicenseId, setEditingLicenseId] = useState(licenses[0].id);

  // Files
  const [coverFile, setCoverFile] = useState<any>(null);
  const [audioFile, setAudioFile] = useState<any>(null);
  const [wavFile, setWavFile] = useState<any>(null);
  const [stemsFile, setStemsFile] = useState<any>(null);

  const pickFile = async (type: 'cover' | 'audio' | 'wav' | 'stems') => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: type === 'cover' ? 'image/*' : type === 'stems' ? 'application/zip' : 'audio/*',
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets[0]) {
        const file = result.assets[0];
        if (type === 'cover') setCoverFile(file);
        else if (type === 'audio') setAudioFile(file);
        else if (type === 'wav') setWavFile(file);
        else if (type === 'stems') setStemsFile(file);
      }
    } catch (err) {
      console.error('Error picking file:', err);
      Alert.alert('Error', 'Failed to pick file');
    }
  };

  const updateLicense = (id: string, updates: Partial<License>) => {
    setLicenses(licenses.map(l => l.id === id ? { ...l, ...updates } : l));
  };

  const publish = async () => {
    if (!title || !audioFile) {
      Alert.alert('Error', 'Please provide title and audio file');
      return;
    }

    setUploading(true);

    try {
      const { data: beat, error } = await supabase
        .from('beats')
        .insert({
          title,
          description,
          genre,
          mood,
          bpm: parseInt(bpm) || 140,
          tags: tags.split(',').map(t => t.trim()).filter(Boolean),
          producer_id: userId,
          licenses: licenses as any,
          published: true,
        })
        .select()
        .single();

      if (error) throw error;

      Alert.alert('Success', 'Beat uploaded successfully!', [
        { text: 'OK', onPress: onSuccess }
      ]);
    } catch (error: any) {
      console.error('Error uploading beat:', error);
      Alert.alert('Error', error.message || 'Failed to upload beat');
    } finally {
      setUploading(false);
    }
  };

  const canNext =
    (step === 0 && title && genre) ||
    (step === 1 && audioFile) ||
    step === 2;

  const editingLicense = licenses.find(l => l.id === editingLicenseId)!;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose}>
          <Ionicons name="close" size={24} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Upload Beat</Text>
        <View style={{ width: 24 }} />
      </View>

      {/* Progress */}
      <View style={styles.progress}>
        {['Info', 'Files', 'Licenses'].map((label, i) => (
          <View key={i} style={styles.progressItem}>
            <View style={[styles.progressDot, step >= i && styles.progressDotActive]}>
              <Text style={[styles.progressText, step >= i && styles.progressTextActive]}>{i + 1}</Text>
            </View>
            <Text style={[styles.progressLabel, step >= i && styles.progressLabelActive]}>{label}</Text>
          </View>
        ))}
      </View>

      <ScrollView style={styles.content}>
        {step === 0 && (
          <View>
            <Text style={styles.sectionTitle}>Beat Information</Text>

            <View style={styles.field}>
              <Text style={styles.label}>Title *</Text>
              <TextInput
                style={styles.input}
                value={title}
                onChangeText={setTitle}
                placeholder="Enter beat title"
                placeholderTextColor="#666"
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Description</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={description}
                onChangeText={setDescription}
                placeholder="Describe your beat"
                placeholderTextColor="#666"
                multiline
                numberOfLines={3}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Genre</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingRight: 16 }}>
                {GENRES.map((g) => (
                  <TouchableOpacity
                    key={g}
                    style={[styles.chip, genre === g && styles.chipActive]}
                    onPress={() => setGenre(g)}
                  >
                    <Text style={[styles.chipText, genre === g && styles.chipTextActive]}>
                      {g}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            <View style={styles.row}>
              <View style={[styles.field, styles.half]}>
                <Text style={styles.label}>BPM</Text>
                <TextInput
                  style={styles.input}
                  value={bpm}
                  onChangeText={setBpm}
                  placeholder="140"
                  keyboardType="numeric"
                  placeholderTextColor="#666"
                />
              </View>

              <View style={[styles.field, styles.half]}>
                <Text style={styles.label}>Mood</Text>
                <TouchableOpacity
                  style={styles.select}
                  onPress={() => {
                    const idx = MOODS.indexOf(mood);
                    setMood(MOODS[(idx + 1) % MOODS.length]);
                  }}
                >
                  <Text style={styles.selectText}>{mood}</Text>
                  <Ionicons name="chevron-down" size={16} color="#666" />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Tags (comma separated)</Text>
              <TextInput
                style={styles.input}
                value={tags}
                onChangeText={setTags}
                placeholder="trap, dark, hard"
                placeholderTextColor="#666"
              />
            </View>
          </View>
        )}

        {step === 1 && (
          <View>
            <Text style={styles.sectionTitle}>Upload Files</Text>

            <TouchableOpacity
              style={[styles.uploadCard, coverFile && styles.uploadCardActive]}
              onPress={() => pickFile('cover')}
            >
              <Ionicons
                name={coverFile ? "checkmark-circle" : "image-outline"}
                size={32}
                color={coverFile ? "#10B981" : "#666"}
              />
              <Text style={styles.uploadTitle}>
                {coverFile ? coverFile.name : 'Cover Artwork'}
              </Text>
              <Text style={styles.uploadSubtitle}>
                {coverFile ? 'Tap to change' : 'JPG or PNG, max 10MB'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.uploadCard, audioFile && styles.uploadCardActive]}
              onPress={() => pickFile('audio')}
            >
              <Ionicons
                name={audioFile ? "checkmark-circle" : "musical-notes-outline"}
                size={32}
                color={audioFile ? "#10B981" : "#666"}
              />
              <Text style={styles.uploadTitle}>
                {audioFile ? audioFile.name : 'Audio Preview (MP3) *'}
              </Text>
              <Text style={styles.uploadSubtitle}>
                {audioFile ? 'Tap to change' : 'Tagged MP3, max 50MB'}
              </Text>
            </TouchableOpacity>

            <Text style={styles.sectionSubtitle}>Downloadable Files (for buyers)</Text>

            <TouchableOpacity
              style={[styles.uploadCard, wavFile && styles.uploadCardActive]}
              onPress={() => pickFile('wav')}
            >
              <Ionicons
                name={wavFile ? "checkmark-circle" : "document-outline"}
                size={32}
                color={wavFile ? "#10B981" : "#666"}
              />
              <Text style={styles.uploadTitle}>
                {wavFile ? wavFile.name : 'WAV File (Optional)'}
              </Text>
              <Text style={styles.uploadSubtitle}>
                {wavFile ? 'Tap to change' : 'High quality WAV, max 400MB'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.uploadCard, stemsFile && styles.uploadCardActive]}
              onPress={() => pickFile('stems')}
            >
              <Ionicons
                name={stemsFile ? "checkmark-circle" : "albums-outline"}
                size={32}
                color={stemsFile ? "#10B981" : "#666"}
              />
              <Text style={styles.uploadTitle}>
                {stemsFile ? stemsFile.name : 'Stems ZIP (Optional)'}
              </Text>
              <Text style={styles.uploadSubtitle}>
                {stemsFile ? 'Tap to change' : 'Trackout stems ZIP, max 1.5GB'}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {step === 2 && (
          <View>
            <Text style={styles.sectionTitle}>Licensing</Text>
            <Text style={styles.sectionSubtitle}>Edit your license terms and pricing</Text>

            {/* License Selector */}
            <View style={styles.licenseTabs}>
              {licenses.map((license) => (
                <TouchableOpacity
                  key={license.id}
                  style={[
                    styles.licenseTab,
                    editingLicenseId === license.id && styles.licenseTabActive
                  ]}
                  onPress={() => setEditingLicenseId(license.id)}
                >
                  <Text style={[styles.licenseTabName, editingLicenseId === license.id && styles.licenseTabNameActive]}>
                    {license.name}
                  </Text>
                  <Text style={styles.licenseTabFiles}>{license.files.join(' · ')}</Text>
                  <Text style={styles.licenseTabPrice}>
                    {license.isNegotiable ? 'Negotiable' : `₦${license.price.toLocaleString()}`}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* License Editor */}
            <View style={styles.licenseEditor}>
              <Text style={styles.licenseEditorTitle}>{editingLicense.name}</Text>
              <Text style={styles.licenseEditorFiles}>{editingLicense.files.join(' · ')}</Text>

              {/* Negotiable Toggle */}
              <TouchableOpacity
                style={styles.negotiableToggle}
                onPress={() => updateLicense(editingLicense.id, { isNegotiable: !editingLicense.isNegotiable })}
              >
                <View style={[styles.checkbox, editingLicense.isNegotiable && styles.checkboxActive]}>
                  {editingLicense.isNegotiable && <Ionicons name="checkmark" size={16} color="#000" />}
                </View>
                <Text style={styles.negotiableLabel}>Make price negotiable (Make an Offer)</Text>
              </TouchableOpacity>

              {/* Price Input (if not negotiable) */}
              {!editingLicense.isNegotiable && (
                <View style={styles.field}>
                  <Text style={styles.label}>Price (₦)</Text>
                  <TextInput
                    style={styles.input}
                    value={String(editingLicense.price)}
                    onChangeText={(text) => updateLicense(editingLicense.id, { price: parseFloat(text) || 0 })}
                    keyboardType="numeric"
                    placeholderTextColor="#666"
                  />
                </View>
              )}

              {/* Streaming Limit */}
              <View style={styles.field}>
                <Text style={styles.label}>Streaming Limit</Text>
                <TextInput
                  style={styles.input}
                  value={editingLicense.streamingLimit}
                  onChangeText={(text) => updateLicense(editingLicense.id, { streamingLimit: text })}
                  placeholder="e.g. 50,000 audio streams"
                  placeholderTextColor="#666"
                />
              </View>

              {/* Distribution Limit */}
              <View style={styles.field}>
                <Text style={styles.label}>Distribution Limit</Text>
                <TextInput
                  style={styles.input}
                  value={editingLicense.distributionLimit}
                  onChangeText={(text) => updateLicense(editingLicense.id, { distributionLimit: text })}
                  placeholder="e.g. 2,500 copies"
                  placeholderTextColor="#666"
                />
              </View>

              {/* License Agreement/Contract */}
              <View style={styles.field}>
                <Text style={styles.label}>License Agreement (buyers must accept)</Text>
                <TextInput
                  style={[styles.input, styles.contractInput]}
                  value={editingLicense.contract}
                  onChangeText={(text) => updateLicense(editingLicense.id, { contract: text })}
                  placeholder="License agreement text..."
                  placeholderTextColor="#666"
                  multiline
                  numberOfLines={8}
                />
              </View>
            </View>
          </View>
        )}

        <View style={{ height: 20 }} />
      </ScrollView>

      {/* Footer - Fixed at bottom with extra space for player */}
      <View style={styles.footer}>
        {step > 0 && (
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => setStep(step - 1)}
          >
            <Text style={styles.backButtonText}>Back</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[styles.nextButton, !canNext && styles.buttonDisabled]}
          onPress={() => {
            if (step < 2) {
              setStep(step + 1);
            } else {
              publish();
            }
          }}
          disabled={!canNext || uploading}
        >
          {uploading ? (
            <ActivityIndicator color="#000" />
          ) : (
            <Text style={styles.nextButtonText}>
              {step === 2 ? 'Publish' : 'Next'}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 50,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#1A1A1A',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFF',
  },
  progress: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 24,
    paddingHorizontal: 40,
  },
  progressItem: {
    alignItems: 'center',
  },
  progressDot: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1A1A1A',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  progressDotActive: {
    backgroundColor: '#FFF',
  },
  progressText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#666',
  },
  progressTextActive: {
    color: '#000',
  },
  progressLabel: {
    fontSize: 12,
    color: '#666',
  },
  progressLabelActive: {
    color: '#FFF',
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
  },
  sectionTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFF',
    marginBottom: 8,
  },
  sectionSubtitle: {
    fontSize: 13,
    color: '#999',
    marginBottom: 24,
  },
  field: {
    marginBottom: 20,
  },
  label: {
    fontSize: 13,
    color: '#999',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#1A1A1A',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#FFF',
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  half: {
    flex: 1,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#1A1A1A',
    marginRight: 8,
  },
  chipActive: {
    backgroundColor: '#FFF',
  },
  chipText: {
    fontSize: 14,
    color: '#666',
  },
  chipTextActive: {
    color: '#000',
    fontWeight: '700',
  },
  select: {
    backgroundColor: '#1A1A1A',
    borderRadius: 8,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  selectText: {
    fontSize: 16,
    color: '#FFF',
  },
  uploadCard: {
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    marginBottom: 16,
  },
  uploadCardActive: {
    borderWidth: 2,
    borderColor: '#10B981',
  },
  uploadTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFF',
    marginTop: 12,
  },
  uploadSubtitle: {
    fontSize: 13,
    color: '#666',
    marginTop: 4,
  },
  licenseTabs: {
    gap: 12,
    marginBottom: 20,
  },
  licenseTab: {
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 16,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  licenseTabActive: {
    borderColor: '#FF4444',
    backgroundColor: '#FF444410',
  },
  licenseTabName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFF',
    marginBottom: 4,
  },
  licenseTabNameActive: {
    color: '#FF4444',
  },
  licenseTabFiles: {
    fontSize: 12,
    color: '#999',
    marginBottom: 4,
  },
  licenseTabPrice: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFD700',
  },
  licenseEditor: {
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 16,
  },
  licenseEditorTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFF',
    marginBottom: 4,
  },
  licenseEditorFiles: {
    fontSize: 13,
    color: '#999',
    marginBottom: 16,
  },
  negotiableToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    backgroundColor: '#FF444410',
    borderWidth: 1,
    borderColor: '#FF444430',
    borderRadius: 8,
    padding: 12,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 4,
    backgroundColor: '#2A2A2A',
    marginRight: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxActive: {
    backgroundColor: '#10B981',
  },
  negotiableLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FF4444',
    flex: 1,
  },
  footer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 16,
    paddingBottom: 160,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: '#1A1A1A',
    backgroundColor: '#000',
  },
  backButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    backgroundColor: '#1A1A1A',
  },
  backButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFF',
  },
  nextButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: '#FFF',
    alignItems: 'center',
  },
  nextButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#000',
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  contractInput: {
    minHeight: 200,
    textAlignVertical: 'top',
    fontSize: 12,
    lineHeight: 18,
  },
});
