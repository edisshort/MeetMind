// MeetMind AI — components/WordCloud.jsx
import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import cloud from 'd3-cloud';

const STOP_WORDS = new Set([
  'the','a','an','and','or','but','in','on','at','to','for','of','is','it','we','this',
  'that','with','be','are','was','were','have','has','had','will','would','could','should',
  'do','did','does','i','you','he','she','they','them','their','our','us','can','just',
  'so','as','if','by','from','up','out','not','no','what','when','who','which','about',
  'like','know','think','really','yeah','okay','right','very','well','also','there','been'
]);

function getWordFrequencies(text, topN = 60) {
  const words = text.toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 3 && !STOP_WORDS.has(w));

  const freq = {};
  words.forEach(w => { freq[w] = (freq[w] || 0) + 1; });

  return Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, topN)
    .map(([text, size]) => ({ text, size }));
}

const COLORS = ['#6c63ff','#4ecdc4','#ff6b9d','#ffd93d','#95e1d3','#a29bfe','#fd79a8'];

export default function WordCloud({ text }) {
  const ref = useRef(null);

  useEffect(() => {
    if (!text || !ref.current) return;
    const words = getWordFrequencies(text);
    if (!words.length) return;

    const width = ref.current.clientWidth || 600;
    const height = 280;

    const maxFreq = words[0].size;
    const fontScale = d3.scaleLinear().domain([1, maxFreq]).range([14, 52]);

    d3.select(ref.current).selectAll('*').remove();

    const svg = d3.select(ref.current)
      .append('svg')
      .attr('width', width)
      .attr('height', height);

    const g = svg.append('g')
      .attr('transform', `translate(${width / 2},${height / 2})`);

    cloud()
      .size([width, height])
      .words(words.map(w => ({ text: w.text, size: fontScale(w.size) })))
      .padding(6)
      .rotate(() => (Math.random() > 0.7 ? 90 : 0))
      .font('Inter, sans-serif')
      .fontSize(d => d.size)
      .on('end', (laid) => {
        g.selectAll('text')
          .data(laid)
          .enter()
          .append('text')
          .style('font-size', d => `${d.size}px`)
          .style('font-family', 'Inter, sans-serif')
          .style('font-weight', d => d.size > 30 ? '700' : '500')
          .style('fill', (_, i) => COLORS[i % COLORS.length])
          .style('cursor', 'default')
          .attr('text-anchor', 'middle')
          .attr('transform', d => `translate(${d.x},${d.y}) rotate(${d.rotate})`)
          .text(d => d.text)
          .append('title')
          .text(d => d.text);
      })
      .start();
  }, [text]);

  return <div ref={ref} style={{ width: '100%', minHeight: 280 }} />;
}
