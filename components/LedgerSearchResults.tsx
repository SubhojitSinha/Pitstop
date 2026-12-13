import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/hooks/useTheme';
import { formatCurrency, formatShortDate } from '@/lib/format';
import type { LedgerRecord } from '@/db/models/Report';
import type { LedgerSearchState } from '@/hooks/useLedgerSearch';

interface LedgerSearchResultsProps {
  search: LedgerSearchState;
  /** Tapping a date header opens that day's full detail. */
  onOpenDay: (date: string) => void;
  emptyText: string;
}

/**
 * Search matches grouped under date headers, newest first. Handles the loading, error, empty and
 * "showing first N of M" states so screens only have to pass the hook's state through.
 */
export function LedgerSearchResults({ search, onOpenDay, emptyText }: LedgerSearchResultsProps) {
  const { colors, radius } = useTheme();
  const { results, totals, loading, error } = search;

  const message = (text: string) => (
    <Text style={{ color: colors.inkFaint, fontSize: 13, textAlign: 'center', marginTop: 12 }}>{text}</Text>
  );

  if (error) return message("Search failed. Please try again.");
  if (results === null) return message('Searching…');
  if (results.length === 0) return loading ? message('Searching…') : message(emptyText);

  const groups: { date: string; items: LedgerRecord[] }[] = [];
  for (const record of results) {
    const last = groups[groups.length - 1];
    if (last && last.date === record.date) last.items.push(record);
    else groups.push({ date: record.date, items: [record] });
  }
  const hiddenCount = totals ? totals.count - results.length : 0;

  return (
    <View style={{ gap: 14, opacity: loading ? 0.5 : 1 }}>
      {groups.map((group) => (
        <View key={group.date} style={{ gap: 8 }}>
          <Pressable onPress={() => onOpenDay(group.date)} hitSlop={6}>
            <Text style={{ color: colors.inkSoft, fontSize: 12, fontWeight: '700' }}>
              {formatShortDate(group.date)} ›
            </Text>
          </Pressable>
          {group.items.map((item) => (
            <View
              key={item.id}
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.line, borderRadius: radius.card },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '700' }} numberOfLines={1}>
                  {item.productName}
                </Text>
                <Text style={{ color: colors.inkFaint, fontSize: 11, marginTop: 1 }}>
                  PID {item.productId} · {item.quantity} × {formatCurrency(item.price)} · {item.time}
                </Text>
              </View>
              <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '700' }}>
                {formatCurrency(item.totalPrice)}
              </Text>
            </View>
          ))}
        </View>
      ))}
      {hiddenCount > 0 ? (
        <Text style={{ color: colors.inkFaint, fontSize: 12, textAlign: 'center' }}>
          Showing the latest {results.length} of {totals?.count} matches. Narrow the date range or search term to see
          the rest.
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
  },
});
