import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useTheme';
import { usePurchaseService, useSaleService } from '@/hooks/useServices';
import { formatCurrency, formatShortDate } from '@/lib/format';
import type { ProductEntry } from '@/db/models/Report';

interface ProductHistoryProps {
  productId: number;
  /** Called when the user taps a past entry — lets the screen copy that price into the price field. */
  onPickPrice: (price: number) => void;
}

const HISTORY_LIMIT = 5;

/** Collapsible "last 5 sales / last 5 purchases" panel for one product. Loads lazily on first expand. */
export function ProductHistory({ productId, onPickPrice }: ProductHistoryProps) {
  const { colors, radius } = useTheme();
  const saleService = useSaleService();
  const purchaseService = usePurchaseService();

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [sales, setSales] = useState<ProductEntry[] | null>(null);
  const [purchases, setPurchases] = useState<ProductEntry[] | null>(null);

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (next && (sales === null || failed)) {
      setLoading(true);
      setFailed(false);
      try {
        const [s, p] = await Promise.all([
          saleService.recentEntriesFor(productId, HISTORY_LIMIT),
          purchaseService.recentEntriesFor(productId, HISTORY_LIMIT),
        ]);
        setSales(s);
        setPurchases(p);
      } catch {
        setFailed(true);
      } finally {
        setLoading(false);
      }
    }
  }

  return (
    <View>
      <Pressable onPress={toggle} hitSlop={6} style={styles.toggle}>
        <Ionicons name="time-outline" size={14} color={colors.inkSoft} />
        <Text style={{ color: colors.inkSoft, fontSize: 12, fontWeight: '700' }}>History</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={14} color={colors.inkFaint} />
      </Pressable>

      {open ? (
        <View
          style={[
            styles.panel,
            { backgroundColor: colors.surface2, borderColor: colors.line, borderRadius: radius.control },
          ]}
        >
          {loading ? (
            <ActivityIndicator color={colors.inkFaint} />
          ) : failed ? (
            <Text style={{ color: colors.danger, fontSize: 12 }}>
              Couldn’t load history. Collapse and expand to retry.
            </Text>
          ) : (
            <>
              <HistorySection
                title="Recent sales"
                accent={colors.sale}
                entries={sales ?? []}
                emptyText="No sales yet"
                onPickPrice={onPickPrice}
              />
              <HistorySection
                title="Recent purchases"
                accent={colors.purchase}
                entries={purchases ?? []}
                emptyText="No purchases yet"
                onPickPrice={onPickPrice}
              />
              <Text style={{ color: colors.inkFaint, fontSize: 10 }}>Tap an entry to use its price.</Text>
            </>
          )}
        </View>
      ) : null}
    </View>
  );
}

interface HistorySectionProps {
  title: string;
  accent: string;
  entries: ProductEntry[];
  emptyText: string;
  onPickPrice: (price: number) => void;
}

function HistorySection({ title, accent, entries, emptyText, onPickPrice }: HistorySectionProps) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ color: accent, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 }}>
        {title}
      </Text>
      {entries.length === 0 ? (
        <Text style={{ color: colors.inkFaint, fontSize: 12 }}>{emptyText}</Text>
      ) : (
        entries.map((e) => (
          <Pressable key={e.id} onPress={() => onPickPrice(e.price)} style={styles.entryRow} hitSlop={4}>
            <Text style={{ color: colors.inkSoft, fontSize: 12 }}>{formatShortDate(e.date)}</Text>
            <Text style={{ color: colors.ink, fontSize: 12, fontWeight: '600' }}>
              {e.quantity} × {formatCurrency(e.price)}
            </Text>
          </Pressable>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start' },
  panel: { marginTop: 8, borderWidth: StyleSheet.hairlineWidth, padding: 10, gap: 10 },
  entryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
});
