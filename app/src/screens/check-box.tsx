// Paste a token address and check it. Used on Home; the edge panel has a native twin.
import Clipboard from '@react-native-clipboard/clipboard'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, TextInput, View } from 'react-native'
import { Button, Card, ErrorText, Label } from '@/src/ui/components'
import { useTheme } from '@/src/ui/theme'

export const MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

// Pulls the first Solana address out of pasted text (e.g. a chat message with "CA: ...").
export function extractMint(text: string): string | null {
  const m = text.match(/[1-9A-HJ-NP-Za-km-z]{32,44}/)
  return m && MINT_RE.test(m[0]) ? m[0] : null
}

export function CheckBox() {
  const t = useTheme()
  const router = useRouter()
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)

  const check = (value: string) => {
    const mint = extractMint(value)
    if (!mint) return setError('No Solana token address found.')
    setError(null)
    router.push(`/token/${mint}`)
  }

  return (
    <Card>
      <Label>Check a token</Label>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder="Paste a token address"
        placeholderTextColor={t.muted}
        autoCapitalize="none"
        autoCorrect={false}
        style={[styles.input, { color: t.text, borderColor: t.border }]}
      />
      {error ? <ErrorText>{error}</ErrorText> : null}
      <View style={styles.row}>
        <Button
          kind="secondary"
          title="Paste"
          style={styles.flex}
          onPress={async () => {
            const s = await Clipboard.getString()
            setText(s)
            check(s)
          }}
        />
        <Button title="Check" style={styles.flex} onPress={() => check(text)} />
      </View>
    </Card>
  )
}

const styles = StyleSheet.create({
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, minHeight: 48, fontSize: 15 },
  row: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
})
