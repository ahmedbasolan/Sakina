import React, { useRef, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated } from 'react-native';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FrostedSurface } from '../components/FrostedSurface';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Colors, Spacing, BorderRadius } from '../theme/DesignSystem';
import { useAuth } from '../context/AuthContext';
import { useAppContext } from '../context/AppContext';

// Navigation Types
import { RootStackParamList, MainTabParamList } from './types';

// Screens
import OnboardingScreen from '../screens/OnboardingScreen';
import { LoginScreen, SignUpScreen, ResetPasswordScreen } from '../screens/AuthScreens';
import HomeScreen from '../screens/HomeScreen';
import PathsScreen from '../screens/PathsScreen';
import ReflectionHistoryScreen from '../screens/ReflectionHistoryScreen';
import SettingsScreen from '../screens/SettingsScreen';
import PrayerCalculationScreen from '../screens/PrayerCalculationScreen';
import GuidanceScreen from '../screens/GuidanceScreen';
import { PathDetailScreen } from '../screens/PathDetailScreen';
import { PathStepScreen } from '../screens/PathStepScreen';
import PrayerTimesScreen from '../screens/PrayerTimesScreen';
import QuranLibraryScreen from '../screens/QuranLibraryScreen';
import MoodHistoryCalendarScreen from '../screens/MoodHistoryCalendarScreen';
import DailyRemindersScreen from '../screens/DailyRemindersScreen';
import LockscreenVersesScreen from '../screens/LockscreenVersesScreen';
import MoodSelectionScreen from '../screens/MoodSelectionScreen';
import LibraryScreen from '../screens/LibraryScreen';
import SurahReaderScreen from '../screens/SurahReaderScreen';
import DuaScreen from '../screens/DuaScreen';
import MyDuasScreen from '../screens/MyDuasScreen';
import SupportSakinaScreen from '../screens/SupportSakinaScreen';
import ReadingScreen from '../screens/ReadingScreen';
import WidgetLinkScreen from '../screens/WidgetLinkScreen';

// Services
import { HapticsService } from '../services/hapticsService';

const RootStack = createStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

// ── Tab metadata ─────────────────────────────────────────────────────
const TAB_ICONS: Record<string, { active: string; inactive: string }> = {
  Home: { active: 'home', inactive: 'home-outline' },
  Journeys: { active: 'compass', inactive: 'compass-outline' },
  Streak: { active: 'fire', inactive: 'fire' },
  Journal: { active: 'feather', inactive: 'feather' },
  Library: { active: 'book-open-variant', inactive: 'book-open-variant-outline' },
};

// ── Single animated tab item ─────────────────────────────────────────
function TabItem({
  routeName,
  focused,
  onPress,
  streakCount,
}: {
  routeName: string;
  focused: boolean;
  onPress: () => void;
  streakCount?: number;
}) {
  const anim = useRef(new Animated.Value(focused ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(anim, {
      toValue: focused ? 1 : 0,
      damping: 18,
      stiffness: 220,
      useNativeDriver: true,
    }).start();
  }, [focused]);

  const icons = TAB_ICONS[routeName] ?? TAB_ICONS.Home;
  const iconName = focused ? icons.active : icons.inactive;
  const isStreak = routeName === 'Streak';
  const hasStreak = isStreak && typeof streakCount === 'number' && streakCount > 0;

  const iconColor = focused ? Colors.accent.primary : 'rgba(255,255,255,0.38)';
  const flameColor = focused ? Colors.accent.primary : `${Colors.accent.primary}6A`;

  const iconScale = anim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.15] });

  return (
    <TouchableOpacity
      style={styles.tabItem}
      onPress={() => {
        HapticsService.impactAsync('LIGHT');
        onPress();
      }}
      activeOpacity={0.8}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
    >
      <View style={styles.iconArea}>
        {/* Icon */}
        <Animated.View style={{ transform: [{ scale: iconScale }] }}>
          <MaterialCommunityIcons
            name={iconName as any}
            size={22}
            color={isStreak ? flameColor : iconColor}
          />
        </Animated.View>

        {/* Streak count badge */}
        {hasStreak && (
          <View style={styles.streakBadge}>
            <Text style={styles.streakBadgeText}>{streakCount}</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

// ── Custom tab bar ────────────────────────────────────────────────────
function CustomTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { streakCount } = useAppContext();
  const bottomEdge = Math.max(20, (insets?.bottom ?? 0) + 8);

  return (
    <View style={[styles.tabBarOuter, { bottom: bottomEdge }]} pointerEvents="box-none">
      <View style={styles.pill}>
        {/* Frosted-glass surface — clipped to the pill's rounded shape. Sits
            behind the tab items; the floating labels still overflow the pill.

            This used to pass `experimentalBlurMethod="dimezisBlurView"` to get
            a real blur on Android. It did — at the price of re-blurring the
            whole screen on every frame the content behind it changed, on all
            five tabs, forever, because this pill is mounted for the entire
            session and always sits over scrolling content. See FrostedSurface
            for the mechanism. With no blur, this fill and `pill` together must
            be nearly opaque: at 0.62, verse text scrolling underneath stayed
            readable between the icons. */}
        <FrostedSurface
          intensity={48}
          androidFill="rgba(7, 15, 26, 0.92)"
          style={styles.pillBlur}
          pointerEvents="none"
        />
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          return (
            <TabItem
              key={route.key}
              routeName={route.name}
              focused={focused}
              streakCount={route.name === 'Streak' ? streakCount : undefined}
              onPress={() => {
                const event = navigation.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!focused && !event.defaultPrevented) {
                  navigation.navigate(route.name);
                }
              }}
            />
          );
        })}
      </View>
    </View>
  );
}

// ── Main tab navigator ────────────────────────────────────────────────
function MainTabNavigator() {
  return (
    <Tab.Navigator
      // `freezeOnBlur` suspends a tab's React tree while it isn't the focused
      // one (via react-freeze, already a react-native-screens dependency).
      // Tabs stay mounted after their first visit, so without this every
      // screen you have ever opened keeps re-rendering behind the one you are
      // looking at — the 60-second clock tick in useHomeData, the mandala
      // rotations, the twinkling stars, all of it, all at once. Screens
      // re-render on focus, so nothing goes stale.
      screenOptions={{ headerShown: false, freezeOnBlur: true }}
      tabBar={(props) => <CustomTabBar {...props} />}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Journeys" component={PathsScreen} />
      <Tab.Screen name="Streak" component={MoodHistoryCalendarScreen} />
      <Tab.Screen name="Journal" component={ReflectionHistoryScreen} />
      <Tab.Screen name="Library" component={LibraryScreen} />
    </Tab.Navigator>
  );
}

// ── Root navigator ────────────────────────────────────────────────────
export default function MainNavigator() {
  const { user, isGuest, loading, isPasswordRecovery } = useAuth();

  if (loading) return <View style={{ flex: 1, backgroundColor: Colors.background.primary }} />;

  // Checked BEFORE the user/guest branch, and deliberately its own isolated
  // stack rather than a screen slotted into the normal one: tapping a
  // password-recovery email link calls supabase.auth.setSession(), which is
  // indistinguishable from a normal sign-in to everything else in the app —
  // without this branch a stale reset link would drop the user straight into
  // Main, signed in, with their old password untouched and nothing reset.
  // Login/SignUp are included here (not just ResetPassword) so the Cancel
  // button has somewhere to send the user without falling through to this
  // same branch's normal `!user && !isGuest` case, which is Onboarding —
  // wrong for someone who already has an account and just wants back in.
  if (isPasswordRecovery) {
    return (
      <RootStack.Navigator screenOptions={{ headerShown: false }} initialRouteName="ResetPassword">
        <RootStack.Screen name="ResetPassword" component={ResetPasswordScreen} />
        <RootStack.Screen name="Login" component={LoginScreen} />
        <RootStack.Screen name="SignUp" component={SignUpScreen} />
      </RootStack.Navigator>
    );
  }

  return (
    <RootStack.Navigator
      // Same reasoning as the tab navigator below, and it matters more here:
      // a pushed screen leaves the one underneath mounted, so opening Support
      // from Guidance left GuidanceScreen's whole immersive scene — the
      // rotating mandala, six twinkling stars, six golden motes, the verse
      // reveal — animating behind an opaque screen the user cannot see.
      // Freezing is React-level only, so native playback (expo-audio) is
      // unaffected, and screens re-render on focus.
      screenOptions={{ headerShown: false, freezeOnBlur: true }}
      initialRouteName={!user && !isGuest ? 'Onboarding' : 'Main'}
      // A deep link (sakina://journeys, see linking.ts) opened on a fresh
      // install targets `Main`, which isn't defined yet, so Onboarding shows.
      // 'lastUnhandled' keeps that target and restores it once onboarding's
      // enterGuestMode swaps these screens in, so the user lands on Journeys
      // instead of Home. It keeps ANY unhandled NAVIGATE to a missing screen,
      // and the last one wins — a notification tap during onboarding
      // (notificationRouter) would be replayed the same way. Onboarding must
      // keep exiting by changing auth state, not by navigating to 'Main':
      // that navigate would itself be stored and overwrite the link.
      // Covered by __tests__/deepLinkAfterOnboarding.test.tsx.
      UNSTABLE_routeNamesChangeBehavior="lastUnhandled"
    >
      {!user && !isGuest ? (
        <RootStack.Screen name="Onboarding" component={OnboardingScreen} />
      ) : (
        <>
          <RootStack.Screen name="Main" component={MainTabNavigator} />
          <RootStack.Screen name="Guidance" component={GuidanceScreen} />
          <RootStack.Screen name="MoodSelection" component={MoodSelectionScreen} />
          <RootStack.Screen name="PathDetail" component={PathDetailScreen} />
          <RootStack.Screen name="PathStep" component={PathStepScreen} />
          <RootStack.Screen name="PrayerTimes" component={PrayerTimesScreen} />
          {/* Home Screen widget taps (sakina://widget/…): resolves, then replaces itself. */}
          <RootStack.Screen name="WidgetLink" component={WidgetLinkScreen} options={{ animation: 'none' }} />
          <RootStack.Screen name="Reading" component={ReadingScreen} options={{ animation: 'none' }} />
          <RootStack.Screen name="QuranLibrary" component={QuranLibraryScreen} />
          <RootStack.Screen name="MoodHistory" component={MoodHistoryCalendarScreen} />
          <RootStack.Screen name="DailyReminders" component={DailyRemindersScreen} />
          <RootStack.Screen name="LockscreenVerses" component={LockscreenVersesScreen} />
          <RootStack.Screen name="Settings" component={SettingsScreen} />
          <RootStack.Screen name="PrayerCalculation" component={PrayerCalculationScreen} />
          <RootStack.Screen name="SurahReader" component={SurahReaderScreen} />
          <RootStack.Screen name="Dua" component={DuaScreen} />
          <RootStack.Screen name="MyDuas" component={MyDuasScreen} />
          <RootStack.Screen name="Support" component={SupportSakinaScreen} />
          <RootStack.Screen name="Login" component={LoginScreen} />
          <RootStack.Screen name="SignUp" component={SignUpScreen} />
        </>
      )}
    </RootStack.Navigator>
  );
}

// ── Styles ────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  // Outer wrapper — overflow visible so the pill's drop shadow renders
  tabBarOuter: {
    position: 'absolute',
    left: 36,
    right: 36,
    overflow: 'visible',
  },

  // The floating pill — frosted glass. No overflow:hidden here so the shadow
  // renders; the BlurView clips itself to the rounded shape.
  pill: {
    flexDirection: 'row',
    // Subtle base fill so iOS casts the shadow (a fully transparent view may not)
    // and so the pill still reads if BlurView is unavailable (e.g. some Androids).
    backgroundColor: 'rgba(7, 15, 26, 0.58)',
    borderRadius: BorderRadius.full,
    height: 60,
    alignItems: 'center',
    paddingHorizontal: Spacing.xs,
    borderWidth: 1,
    // Brighter than the surface it sits on so the pill reads as a raised sheet
    // of glass with a lit edge, not a hole cut in the background.
    borderColor: 'rgba(255, 255, 255, 0.20)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    // Deeper and wider than before: the shadow is what separates the pill from
    // the list scrolling underneath it, and at 0.45/20 the two were merging.
    shadowOpacity: 0.6,
    shadowRadius: 26,
    elevation: 24,
  },
  // Clipped frosted surface filling the pill, with a translucent navy tint over
  // the blur for contrast against bright content scrolling beneath.
  pillBlur: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: BorderRadius.full,
    overflow: 'hidden',
    backgroundColor: 'rgba(7, 15, 26, 0.42)',
  },

  // Each tab's touch target
  tabItem: {
    flex: 1,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Icon area — fixed size so animations don't affect sibling layout
  iconArea: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Streak count badge
  streakBadge: {
    position: 'absolute',
    top: 4,
    right: 2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: Spacing.xs,
    backgroundColor: Colors.accent.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#0A121C',
    letterSpacing: 0.2,
  },
});
