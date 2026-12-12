
import { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { IconButton, EmptyState } from '../components/ui';
import { ProductGrid } from '../components/ProductGrid';
import { useApi, usePaged } from '../hooks/useApi';
import { usePrefs } from '../store/prefs';
import { useLocation, storeParams } from '../store/location';
import { colors } from '../theme';

const GREEN = '#287A3D';
const DARK = '#202820';

const getCategoryEmoji = (name = '') => {
  const n = name.toLowerCase();

  if (/fruit|apple|mango|banana|orange|grape|berry|kinnow/.test(n)) return '🍎';
  if (/vegetable|sabzi|veggie/.test(n)) return '🥦';
  if (/leaf|green|spinach|saag/.test(n)) return '🥬';
  if (/root|potato|onion|carrot/.test(n)) return '🥕';
  if (/citrus|lemon/.test(n)) return '🍋';
  if (/exotic/.test(n)) return '🥑';
  if (/dry fruit|nuts/.test(n)) return '🥜';
  if (/herb|masala|spice/.test(n)) return '🌿';
  return '🍃';
};

export default function Search() {
  const { q: initial = '' } = useLocalSearchParams();
  const [text, setText] = useState(String(initial));
  const [q, setQ] = useState(String(initial));
  const [tab, setTab] = useState('all');

  const recent = usePrefs((s) => s.recentSearches);
  const { data: cats } = useApi('/categories');
  const storeId = useLocation((s) => s.storeId);

  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), 350);
    return () => clearTimeout(timer);
  }, [text]);

  const category = tab === 'all' ? undefined : tab;

  const params = useMemo(
    () => ({
      ...storeParams(),
      q,
      ...(category && { category }),
    }),
    [q, category, storeId]
  );

  const list = usePaged(q.length >= 2 ? '/products' : null, params);

  const suggest = useApi(q.length >= 2 ? '/search/suggest' : null, useMemo(() => ({ ...storeParams(), q }), [q, storeId])); // eslint-disable-line react-hooks/exhaustive-deps
  const suggestions = [
    ...(suggest.data?.products || []).map((p) => ({ key: p._id, label: p.name, run: () => { usePrefs.getState().addSearch(q); router.push(`/product/${p.slug}`); } })),
    ...(suggest.data?.tags || []).map((t) => ({ key: `tag-${t}`, label: `#${t}`, run: () => submit(t) })),
  ];

  const submit = (value = text) => {
    const v = value.trim();
    if (!v) return;

    usePrefs.getState().addSearch(v);
    setText(v);
    setQ(v);
  };

  const clearSearch = () => {
    setText('');
    setQ('');
    setTab('all');
  };

  const openCategory = (c) => {
    router.push({
      pathname: '/category/[id]',
      params: { id: c._id, name: c.name },
    });
  };

  const searching = q.length >= 2;

  return (
    <Screen>
      <View style={styles.screen}>

        {/* Search Header */}
        <View style={styles.header}>
          <IconButton
            name="arrow-back"
            onPress={() => router.back()}
          />

          <View style={styles.searchBox}>
            <Ionicons name="search" size={19} color={GREEN} />

            <TextInput
              value={text}
              onChangeText={setText}
              autoFocus
              placeholder="Search apple, सेब, aam..."
              placeholderTextColor="#9A9F99"
              returnKeyType="search"
              onSubmitEditing={() => submit()}
              autoCorrect={false}
              style={styles.input}
            />

            {text.length > 0 && (
              <Pressable onPress={clearSearch} hitSlop={10}>
                <Ionicons
                  name="close-circle"
                  size={20}
                  color="#A5AAA4"
                />
              </Pressable>
            )}
          </View>
        </View>

        {searching ? (
          <View style={{ flex: 1 }}>

            {/* Results heading */}
            <View style={styles.resultsHeading}>
              <Text style={styles.resultsTitle}>Results</Text>
              <Text style={styles.resultsQuery}>for "{q}"</Text>
            </View>

            {/* Auto suggestions */}
            {suggestions.length > 0 && (
              <ScrollView
                horizontal
                keyboardShouldPersistTaps="handled"
                showsHorizontalScrollIndicator={false}
                style={{ flexGrow: 0 }}
                contentContainerStyle={styles.filters}
              >
                {suggestions.map((s) => (
                  <Pressable key={s.key} onPress={s.run} style={styles.suggestion}>
                    <Ionicons name="search-outline" size={13} color={GREEN} />
                    <Text style={styles.filterText}>{s.label}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}

            {/* Category filters */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ flexGrow: 0 }}
              contentContainerStyle={styles.filters}
            >
              <Pressable
                onPress={() => setTab('all')}
                style={[
                  styles.filter,
                  tab === 'all' && styles.filterActive,
                ]}
              >
                <Text style={[
                  styles.filterText,
                  tab === 'all' && styles.filterTextActive,
                ]}>
                  All
                </Text>
              </Pressable>

              {(cats || []).map((c) => (
                <Pressable
                  key={c._id}
                  onPress={() => setTab(c._id)}
                  style={[
                    styles.filter,
                    tab === c._id && styles.filterActive,
                  ]}
                >
                  <Text style={[
                    styles.filterText,
                    tab === c._id && styles.filterTextActive,
                  ]}>
                    {c.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            <ProductGrid
              list={list}
              rows
              empty={
                <EmptyState
                  icon="search-outline"
                  title={`No results for "${q}"`}
                  text="Try searching with another product name."
                />
              }
            />
          </View>
        ) : (
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
          >

            {/* Intro */}
            <View style={styles.intro}>
              <Text style={styles.heading}>
                Find your fresh favourites
              </Text>
              <Text style={styles.subheading}>
                What would you like us to deliver today?
              </Text>
            </View>

            {/* Recent Searches */}
            {recent.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <View style={styles.headingRow}>
                    <Ionicons
                      name="time-outline"
                      size={18}
                      color="#555E55"
                    />
                    <Text style={styles.sectionTitle}>
                      Recent searches
                    </Text>
                  </View>

                  <Pressable
                    onPress={() => usePrefs.getState().clearSearches()}
                    hitSlop={10}
                  >
                    <Text style={styles.clear}>Clear</Text>
                  </Pressable>
                </View>

                {recent.map((r) => (
                  <Pressable
                    key={r}
                    onPress={() => submit(r)}
                    style={styles.recentItem}
                  >
                    <Ionicons
                      name="search-outline"
                      size={17}
                      color="#929A92"
                    />

                    <Text style={styles.recentText}>{r}</Text>

                    <Ionicons
                      name="arrow-up-outline"
                      size={16}
                      color="#929A92"
                    />
                  </Pressable>
                ))}
              </View>
            )}

            {/* Categories */}
            <View style={styles.section}>
              <View style={styles.headingRow}>
                <Text style={styles.sectionTitle}>
                  Shop by category
                </Text>
              </View>

              <Text style={styles.categorySubtitle}>
                Explore our fresh collection
              </Text>

              <View style={styles.categoryGrid}>
                {(cats || []).map((c, i) => (
                  <Pressable
                    key={c._id}
                    onPress={() => openCategory(c)}
                    style={({ pressed }) => [
                      styles.categoryCard,
                      pressed && styles.categoryPressed,
                    ]}
                  >
                    <View style={[
                      styles.categoryVisual,
                      { backgroundColor: [
                        '#EFF7E9',
                        '#FFF2E9',
                        '#EDF5F3',
                        '#FFF6DF',
                      ][i % 4] },
                    ]}>
                      <Text style={styles.categoryEmoji}>
                        {getCategoryEmoji(c.name)}
                      </Text>
                    </View>

                    <View style={styles.categoryBottom}>
                      <Text
                        numberOfLines={2}
                        style={styles.categoryName}
                      >
                        {c.name}
                      </Text>

                      <Ionicons
                        name="chevron-forward"
                        size={15}
                        color="#777F76"
                      />
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>

            {/* Empty state */}
            {!recent.length && !(cats || []).length && (
              <View style={styles.empty}>
                <Text style={{ fontSize: 36 }}>🍎</Text>
                <Text style={styles.emptyTitle}>
                  Freshness starts here
                </Text>
                <Text style={styles.emptyText}>
                  Search for apples, tomatoes, kinnow and more.
                </Text>
              </View>
            )}

            {/* Trust strip */}
            <View style={styles.trust}>
              <Ionicons
                name="checkmark-circle"
                size={17}
                color={GREEN}
              />
              <Text style={styles.trustText}>
                Fresh produce, carefully selected for you
              </Text>
            </View>

          </ScrollView>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 15,
    paddingTop: 8,
    paddingBottom: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F0F1EE',
  },

  searchBox: {
    flex: 1,
    height: 49,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    backgroundColor: '#F5F7F4',
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#E9ECE7',
  },

  input: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    color: DARK,
    paddingVertical: 0,
  },

  content: {
    paddingHorizontal: 17,
    paddingBottom: 35,
  },

  intro: {
    paddingTop: 25,
    paddingBottom: 25,
  },

  heading: {
    fontSize: 23,
    fontWeight: '900',
    letterSpacing: -0.8,
    color: DARK,
  },

  subheading: {
    fontSize: 13,
    color: '#858C84',
    marginTop: 7,
  },

  section: {
    marginBottom: 27,
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 11,
  },

  headingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: DARK,
  },

  clear: {
    fontSize: 12,
    fontWeight: '700',
    color: GREEN,
  },

  recentItem: {
    minHeight: 47,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F1EE',
  },

  recentText: {
    flex: 1,
    fontSize: 14,
    color: '#424A42',
    fontWeight: '500',
  },

  categorySubtitle: {
    fontSize: 12,
    color: '#90978F',
    marginTop: 5,
    marginBottom: 15,
  },

  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },

  categoryCard: {
    width: '47%',
    flexGrow: 1,
    flexBasis: '40%',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#ECEFEB',
    borderRadius: 15,
  },

  categoryPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.98 }],
  },

  categoryVisual: {
    height: 91,
    alignItems: 'center',
    justifyContent: 'center',
  },

  categoryEmoji: {
    fontSize: 43,
  },

  categoryBottom: {
    minHeight: 43,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 11,
    paddingVertical: 9,
    gap: 5,
  },

  categoryName: {
    flex: 1,
    fontSize: 12,
    fontWeight: '800',
    color: '#303830',
  },

  empty: {
    alignItems: 'center',
    paddingVertical: 35,
  },

  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: DARK,
    marginTop: 10,
  },

  emptyText: {
    fontSize: 12,
    color: '#899189',
    marginTop: 5,
    textAlign: 'center',
  },

  trust: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 14,
    backgroundColor: '#F2F7EF',
    borderRadius: 11,
    marginTop: 4,
  },

  trustText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#527052',
  },

  resultsHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 16,
    paddingTop: 13,
    paddingBottom: 12,
  },

  resultsTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: DARK,
  },

  resultsQuery: {
    fontSize: 13,
    color: '#858C84',
  },

  filters: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 8,
  },

  filter: {
    paddingHorizontal: 17,
    paddingVertical: 9,
    borderRadius: 30,
    backgroundColor: '#F4F6F2',
    borderWidth: 1,
    borderColor: '#EBEEE8',
  },

  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FAFCF9',
  },

  filterActive: {
    backgroundColor: GREEN,
    borderColor: GREEN,
  },

  filterText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#555E55',
  },

  filterTextActive: {
    color: '#FFFFFF',
  },
});
