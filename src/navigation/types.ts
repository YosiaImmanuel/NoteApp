import { NativeStackScreenProps } from '@react-navigation/native-stack';

export type RootStackParamList = {
  Login: undefined;
  Register: undefined;
  Notes: undefined;
  Profile: undefined;
};

export type LoginScreenProps = NativeStackScreenProps<RootStackParamList, 'Login'>;
export type RegisterScreenProps = NativeStackScreenProps<RootStackParamList, 'Register'>;
export type NotesScreenProps = NativeStackScreenProps<RootStackParamList, 'Notes'>;
export type ProfileScreenProps = NativeStackScreenProps<RootStackParamList, 'Profile'>;
