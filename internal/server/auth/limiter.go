package auth

import (
	"sync"
	"time"
)

// limiter allows limit attempts per key in each period, from the first
// attempt of the period.
type limiter struct {
	limit  int
	period time.Duration

	mu      sync.Mutex
	windows map[string]window
}

type window struct {
	start    time.Time
	attempts int
}

func newLimiter(limit int, period time.Duration) *limiter {
	return &limiter{limit: limit, period: period, windows: make(map[string]window)}
}

// allow counts an attempt of key. It returns false, with the time to wait,
// when key has used up its attempts.
func (l *limiter) allow(key string) (bool, time.Duration) {
	l.mu.Lock()
	defer l.mu.Unlock()

	now := time.Now()
	for windowKey, current := range l.windows {
		if now.Sub(current.start) >= l.period {
			delete(l.windows, windowKey)
		}
	}

	current, ok := l.windows[key]
	if !ok {
		current = window{start: now}
	}
	if current.attempts >= l.limit {
		return false, current.start.Add(l.period).Sub(now)
	}
	current.attempts++
	l.windows[key] = current
	return true, 0
}
