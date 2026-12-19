import { Component } from 'react'
import { StyleSheet, Text, View } from 'react-native'

// A prototype that throws while rendering shows this instead of taking the
// hub down with it. The crumb and the edge pan still work, so you can leave.
export class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error(`[hub] ${this.props.name} crashed`, error, info?.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children
    return <Failed name={this.props.name} error={this.state.error} background={this.props.background} />
  }
}

export function Failed({ name, error, background }) {
  return (
    <View style={[styles.fill, { backgroundColor: background ?? '#000' }]}>
      <Text style={styles.title}>{name} hit an error.</Text>
      <Text style={styles.body} numberOfLines={6}>
        {String(error?.message ?? error)}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  title: { color: '#fff', fontSize: 17, fontWeight: '600', marginBottom: 8 },
  body: { color: 'rgba(255,255,255,0.6)', fontSize: 13, textAlign: 'center' },
})
