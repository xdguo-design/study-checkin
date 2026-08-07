Page({
  data: {
    nav: 'search',
    cat: 'hotels',
    favs: { villa: false, forest: false, city: false },
    catList: [
      { key: 'hotels', label: 'Hotels' },
      { key: 'flight', label: 'Flight', icon: '/images/icons/flight.svg' },
      { key: 'car', label: 'Rental Car', icon: '/images/icons/car.svg' },
      { key: 'stays', label: 'Stays' },
      { key: 'exp', label: 'Experiences' }
    ],
    navItems: [
      { key: 'home', label: 'Home', icon: '/images/icons/home.svg' },
      { key: 'search', label: 'Search', icon: '/images/icons/search.svg' },
      { key: 'wishlist', label: 'Wishlist', icon: '/images/icons/heart.svg' },
      { key: 'profile', label: 'Profile', icon: '/images/icons/user.svg' }
    ]
  },

  onCat(e) {
    this.setData({ cat: e.currentTarget.dataset.cat });
  },

  toggleFav(e) {
    const key = e.currentTarget.dataset.key;
    this.setData({ ['favs.' + key]: !this.data.favs[key] });
  },

  goDetail() {
    wx.navigateTo({ url: '/pages/detail/detail' });
  },

  onMore() {
    wx.showToast({ title: 'See all coming soon', icon: 'none' });
  },

  onBell() {
    wx.showToast({ title: 'No new notifications', icon: 'none' });
  },

  onFilter() {
    wx.showToast({ title: 'Filter coming soon', icon: 'none' });
  },

  onNav(e) {
    const n = e.currentTarget.dataset.nav;
    if (n === 'home') {
      wx.reLaunch({ url: '/pages/index/index' });
      return;
    }
    if (n === 'wishlist') {
      wx.navigateTo({ url: '/pages/detail/detail' });
      return;
    }
    if (n === 'profile') {
      wx.showToast({ title: 'Profile coming soon', icon: 'none' });
      return;
    }
    this.setData({ nav: 'search' });
  }
});
