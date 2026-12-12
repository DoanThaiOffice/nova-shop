import { Link } from 'react-router-dom'
import { Empty } from '../components/UI'

export default function NotFound() {
  return (
    <div className="container section">
      <Empty title="Không tìm thấy trang (404)">
        <Link to="/" className="btn btn-primary">Về trang chủ</Link>
      </Empty>
    </div>
  )
}
