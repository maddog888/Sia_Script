import { h } from 'vue'
import { SPECS } from './specs.js'

/**
 * 递归渲染组件树（纯 JS 组件，便于自引用）
 */
export const NodeRenderer = {
  name: 'NodeRenderer',
  props: {
    node: { type: Object, required: true },
    selectedId: { type: String, default: '' },
    isDesign: { type: Boolean, default: true },
  },
  emits: ['select'],
  setup(props, { emit }) {
    return () => {
      const spec = SPECS[props.node.type] || SPECS.text
      const children = (props.node.children || []).map((child) =>
        h(NodeRenderer, {
          node: child,
          selectedId: props.selectedId,
          isDesign: props.isDesign,
          onSelect: (id) => emit('select', id),
        }),
      )
      return spec.render(h, props.node, children, {
        isDesign: props.isDesign,
        selectedId: props.selectedId,
        select: (id) => emit('select', id),
      })
    }
  },
}

export default NodeRenderer
